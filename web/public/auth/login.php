<?php
require_once __DIR__ . '/_common.php';

start_secure_session();
json_headers();
require_post();

$data = read_json_body();
$username = trim($data['username'] ?? '');
$password = $data['password'] ?? '';

if (!$username || !$password) {
    json_out(400, ['error' => 'Username and password required']);
}

try {
    $pdo = db();
} catch (PDOException $e) {
    json_out(500, ['error' => 'Database error']);
}

$stmt = $pdo->prepare('SELECT id, username, password_hash, email_verified FROM users WHERE username = ?');
$stmt->execute([$username]);
$user = $stmt->fetch(PDO::FETCH_ASSOC);

if (!$user || !password_verify($password, $user['password_hash'])) {
    json_out(401, ['error' => 'Invalid username or password']);
}

if (!(int) $user['email_verified']) {
    json_out(403, [
        'error' => 'Please confirm your email address before signing in.',
        'unverified' => true,
    ]);
}

session_regenerate_id(true);
$_SESSION['user_id'] = $user['id'];
$_SESSION['username'] = $user['username'];

echo json_encode(['username' => $user['username']]);
