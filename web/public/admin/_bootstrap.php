<?php
// Shared helpers for the admin endpoints. Same DB config and secure-session
// setup as the auth/progress endpoints, plus an admin-only guard.
require_once '/home/ataciden/auth_config.php';

session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'secure' => true]);
session_start();
header('Content-Type: application/json');
header('Cache-Control: no-store');

function getPdo(): PDO
{
    global $DB_HOST, $DB_NAME, $DB_USER, $DB_PASS;
    static $pdo = null;
    if ($pdo === null) {
        try {
            $pdo = new PDO(
                "mysql:host={$DB_HOST};dbname={$DB_NAME};charset=utf8mb4",
                $DB_USER, $DB_PASS,
                [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
            );
        } catch (PDOException $e) {
            http_response_code(500);
            exit(json_encode(['error' => 'Database error']));
        }
    }
    return $pdo;
}

function requireMethod(string $method): void
{
    if ($_SERVER['REQUEST_METHOD'] !== $method) {
        http_response_code(405);
        exit(json_encode(['error' => 'Method not allowed']));
    }
}

// Ensure the caller is signed in AND flagged as an admin. Returns the admin's
// own user id. Anything short of that gets 401 (no session) or 403 (not admin).
function requireAdmin(PDO $pdo): int
{
    if (empty($_SESSION['user_id'])) {
        http_response_code(401);
        exit(json_encode(['error' => 'Not authenticated']));
    }
    $userId = (int) $_SESSION['user_id'];

    $stmt = $pdo->prepare('SELECT is_admin FROM users WHERE id = ?');
    $stmt->execute([$userId]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$row || !(int) $row['is_admin']) {
        http_response_code(403);
        exit(json_encode(['error' => 'Admin access required']));
    }
    return $userId;
}
