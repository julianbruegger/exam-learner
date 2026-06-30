<?php
session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'secure' => true]);
session_start();
header('Content-Type: application/json');
header('Cache-Control: no-store');

if (empty($_SESSION['username'])) {
    http_response_code(401);
    exit(json_encode(['error' => 'Not authenticated']));
}

echo json_encode(['username' => $_SESSION['username']]);
