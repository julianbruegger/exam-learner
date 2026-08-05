<?php
// Complete a password reset: consume the token and set the new password.
require_once __DIR__ . '/_common.php';

json_headers();
require_post();

$data = read_json_body();
$token = trim($data['token'] ?? '');
$password = $data['password'] ?? '';

if ($token === '') {
    json_out(400, ['error' => 'Missing reset token']);
}
if (strlen($password) < 8) {
    json_out(400, ['error' => 'Password must be at least 8 characters']);
}

try {
    $pdo = db();
    $userId = consume_email_token($pdo, $token, 'reset');
    if ($userId === null) {
        json_out(400, ['error' => 'This reset link is invalid or has expired.']);
    }

    $hash = password_hash($password, PASSWORD_BCRYPT);
    // Completing a reset also proves email ownership, so mark it verified.
    $pdo->prepare('UPDATE users SET password_hash = ?, email_verified = 1 WHERE id = ?')
        ->execute([$hash, $userId]);
} catch (Throwable $e) {
    error_log('Password reset failed: ' . $e->getMessage());
    json_out(500, ['error' => 'Could not reset your password. Please try again.']);
}

json_out(200, ['ok' => true, 'message' => 'Your password has been updated. You can now sign in.']);
