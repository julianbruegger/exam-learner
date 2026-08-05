<?php
// Start a password reset. Always responds 200 with the same body regardless of
// whether the email exists, to avoid leaking which addresses are registered.
require_once __DIR__ . '/_common.php';
require_once __DIR__ . '/mailer.php';

json_headers();
require_post();

$data = read_json_body();
$email = trim($data['email'] ?? '');

$genericOk = ['ok' => true, 'message' => 'If that email is registered, a reset link is on its way.'];

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    json_out(200, $genericOk);
}

try {
    $pdo = db();
    $stmt = $pdo->prepare('SELECT id, username FROM users WHERE email = ?');
    $stmt->execute([$email]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if ($user) {
        $token = create_email_token($pdo, (int) $user['id'], 'reset', 3600);
        $link = app_base_url() . '/reset?token=' . urlencode($token);
        send_reset_email($email, $user['username'], $link);
    }
} catch (Throwable $e) {
    // Swallow errors so the response stays uniform; log for diagnostics.
    error_log('Password reset request failed: ' . $e->getMessage());
}

json_out(200, $genericOk);
