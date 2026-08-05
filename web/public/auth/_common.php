<?php
// Shared helpers for the auth endpoints. DB credentials come from the
// non-webroot config; mail credentials come from environment secrets
// (see mailer.php).
require_once '/home/ataciden/auth_config.php';

function db(): PDO
{
    global $DB_HOST, $DB_NAME, $DB_USER, $DB_PASS;
    static $pdo = null;
    if ($pdo === null) {
        $pdo = new PDO(
            "mysql:host={$DB_HOST};dbname={$DB_NAME};charset=utf8mb4",
            $DB_USER,
            $DB_PASS,
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
        );
    }
    return $pdo;
}

function start_secure_session(): void
{
    session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'secure' => true]);
    session_start();
}

function json_headers(): void
{
    header('Content-Type: application/json');
    header('Cache-Control: no-store');
}

function json_out(int $code, array $data): void
{
    http_response_code($code);
    echo json_encode($data);
    exit;
}

function require_post(): void
{
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        json_out(405, ['error' => 'Method not allowed']);
    }
}

function read_json_body(): array
{
    $data = json_decode(file_get_contents('php://input'), true);
    return is_array($data) ? $data : [];
}

// Absolute base URL for building links in emails. Prefer an explicit
// APP_BASE_URL secret; otherwise derive from the current request.
function app_base_url(): string
{
    $env = getenv('APP_BASE_URL');
    if ($env) {
        return rtrim($env, '/');
    }
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['SERVER_PORT'] ?? '') == 443);
    $scheme = $https ? 'https' : 'http';
    $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
    return $scheme . '://' . $host;
}

// Create a single-use token of the given type, returning the raw token to be
// emailed. Any previous unused token of the same type for this user is dropped.
function create_email_token(PDO $pdo, int $userId, string $type, int $ttlSeconds): string
{
    $raw = bin2hex(random_bytes(32));
    $hash = hash('sha256', $raw);
    $expires = (new DateTimeImmutable("+{$ttlSeconds} seconds"))->format('Y-m-d H:i:s');

    $pdo->prepare('DELETE FROM email_tokens WHERE user_id = ? AND type = ? AND used_at IS NULL')
        ->execute([$userId, $type]);
    $pdo->prepare('INSERT INTO email_tokens (user_id, type, token_hash, expires_at) VALUES (?, ?, ?, ?)')
        ->execute([$userId, $type, $hash, $expires]);

    return $raw;
}

// Validate and consume a token. Returns the user_id on success, or null if the
// token is unknown, wrong type, already used, or expired.
function consume_email_token(PDO $pdo, string $raw, string $type): ?int
{
    $hash = hash('sha256', $raw);
    $stmt = $pdo->prepare(
        'SELECT id, user_id FROM email_tokens
         WHERE token_hash = ? AND type = ? AND used_at IS NULL AND expires_at > NOW()'
    );
    $stmt->execute([$hash, $type]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        return null;
    }
    $pdo->prepare('UPDATE email_tokens SET used_at = NOW() WHERE id = ?')->execute([$row['id']]);
    return (int) $row['user_id'];
}
