<?php
require_once __DIR__ . '/_common.php';

start_secure_session();
json_headers();

if (empty($_SESSION['user_id'])) {
    http_response_code(401);
    exit(json_encode(['error' => 'Not authenticated']));
}

// Look up the admin flag fresh each time so a promotion/demotion takes effect
// on the user's next request without needing them to sign out and back in.
$isAdmin = false;
try {
    $stmt = db()->prepare('SELECT is_admin FROM users WHERE id = ?');
    $stmt->execute([(int) $_SESSION['user_id']]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    $isAdmin = $row ? (bool) (int) $row['is_admin'] : false;
} catch (Throwable $e) {
    // If the lookup fails, fall back to a non-admin view rather than erroring.
    $isAdmin = false;
}

echo json_encode([
    'username' => $_SESSION['username'] ?? '',
    'isAdmin'  => $isAdmin,
]);
