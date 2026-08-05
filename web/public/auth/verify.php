<?php
// Target of the confirmation link in the verification email. This is a browser
// navigation (GET), so it redirects back to the app rather than returning JSON.
require_once __DIR__ . '/_common.php';

$base = app_base_url();
$token = $_GET['token'] ?? '';

if ($token === '') {
    header('Location: ' . $base . '/?verified=0');
    exit;
}

try {
    $pdo = db();
    $userId = consume_email_token($pdo, $token, 'verify');
    if ($userId === null) {
        header('Location: ' . $base . '/?verified=0');
        exit;
    }
    $pdo->prepare('UPDATE users SET email_verified = 1 WHERE id = ?')->execute([$userId]);
    header('Location: ' . $base . '/?verified=1');
} catch (Throwable $e) {
    error_log('Verify failed: ' . $e->getMessage());
    header('Location: ' . $base . '/?verified=0');
}
