<?php
require_once '/home/ataciden/auth_config.php';
session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'secure' => true]);
session_start();
header('Content-Type: application/json');
header('Cache-Control: no-store');

function requireUserId(): int
{
    if (empty($_SESSION['user_id'])) {
        http_response_code(401);
        exit(json_encode(['error' => 'Not authenticated']));
    }
    return (int) $_SESSION['user_id'];
}

function getPdo(): PDO
{
    global $DB_HOST, $DB_NAME, $DB_USER, $DB_PASS;
    try {
        return new PDO(
            "mysql:host={$DB_HOST};dbname={$DB_NAME};charset=utf8mb4",
            $DB_USER, $DB_PASS,
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
        );
    } catch (PDOException $e) {
        http_response_code(500);
        exit(json_encode(['error' => 'Database error']));
    }
}

function requireMethod(string $method): void
{
    if ($_SERVER['REQUEST_METHOD'] !== $method) {
        http_response_code(405);
        exit(json_encode(['error' => 'Method not allowed']));
    }
}
