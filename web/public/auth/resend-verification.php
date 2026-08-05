<?php
// Resend the confirmation email for an unverified account. Uniform 200 response
// so it can't be used to probe which emails are registered.
require_once __DIR__ . '/_common.php';
require_once __DIR__ . '/mailer.php';

json_headers();
require_post();

$data = read_json_body();
$email = trim($data['email'] ?? '');

$genericOk = ['ok' => true, 'message' => 'If that account needs confirming, a new link is on its way.'];

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    json_out(200, $genericOk);
}

try {
    $pdo = db();
    $stmt = $pdo->prepare('SELECT id, username, email_verified FROM users WHERE email = ?');
    $stmt->execute([$email]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if ($user && !(int) $user['email_verified']) {
        $token = create_email_token($pdo, (int) $user['id'], 'verify', 24 * 3600);
        $link = app_base_url() . '/auth/verify.php?token=' . urlencode($token);
        send_verification_email($email, $user['username'], $link);
    }
} catch (Throwable $e) {
    error_log('Resend verification failed: ' . $e->getMessage());
}

json_out(200, $genericOk);
