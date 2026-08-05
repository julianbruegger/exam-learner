<?php
require_once __DIR__ . '/_common.php';
require_once __DIR__ . '/mailer.php';

start_secure_session();
json_headers();
require_post();

$data = read_json_body();
$username = trim($data['username'] ?? '');
$email = trim($data['email'] ?? '');
$password = $data['password'] ?? '';

if (strlen($username) < 3 || strlen($username) > 50) {
    json_out(400, ['error' => 'Username must be 3–50 characters']);
}
if (!preg_match('/^[a-zA-Z0-9_]+$/', $username)) {
    json_out(400, ['error' => 'Username may only contain letters, numbers, and underscores']);
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 255) {
    json_out(400, ['error' => 'Enter a valid email address']);
}
if (strlen($password) < 8) {
    json_out(400, ['error' => 'Password must be at least 8 characters']);
}

try {
    $pdo = db();
} catch (PDOException $e) {
    json_out(500, ['error' => 'Database error']);
}

$stmt = $pdo->prepare('SELECT id FROM users WHERE username = ?');
$stmt->execute([$username]);
if ($stmt->fetch()) {
    json_out(409, ['error' => 'Username already taken']);
}

$stmt = $pdo->prepare('SELECT id FROM users WHERE email = ?');
$stmt->execute([$email]);
if ($stmt->fetch()) {
    json_out(409, ['error' => 'An account with that email already exists']);
}

$hash = password_hash($password, PASSWORD_BCRYPT);
$stmt = $pdo->prepare('INSERT INTO users (username, email, password_hash, email_verified) VALUES (?, ?, ?, 0)');
$stmt->execute([$username, $email, $hash]);
$userId = (int) $pdo->lastInsertId();

// Send the confirmation email. If it fails, roll the account back so the
// username/email stay free and the user can retry.
try {
    $token = create_email_token($pdo, $userId, 'verify', 24 * 3600);
    $link = app_base_url() . '/auth/verify.php?token=' . urlencode($token);
    send_verification_email($email, $username, $link);
} catch (Throwable $e) {
    $pdo->prepare('DELETE FROM users WHERE id = ?')->execute([$userId]);
    error_log('Registration email failed: ' . $e->getMessage());
    json_out(500, ['error' => 'Could not send the confirmation email. Please try again later.']);
}

// Do not log the user in — login is blocked until they confirm their email.
json_out(201, [
    'pendingVerification' => true,
    'email' => $email,
    'message' => 'Check your email to confirm your account.',
]);
