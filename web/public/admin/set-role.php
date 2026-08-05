<?php
// POST /admin/set-role.php  { "userId": <int>, "isAdmin": <bool> }
// Promote a user to admin or demote them back to a normal account.
require_once __DIR__ . '/_bootstrap.php';

requireMethod('POST');
$pdo = getPdo();
$adminId = requireAdmin($pdo);

$data = json_decode(file_get_contents('php://input'), true) ?: [];
$targetId = isset($data['userId']) ? (int) $data['userId'] : 0;
$makeAdmin = !empty($data['isAdmin']);

if ($targetId <= 0) {
    http_response_code(400);
    exit(json_encode(['error' => 'Missing or invalid userId']));
}

// Guard against self-lockout: an admin cannot strip their own admin rights.
if ($targetId === $adminId && !$makeAdmin) {
    http_response_code(400);
    exit(json_encode(['error' => 'You cannot remove your own admin access']));
}

$stmt = $pdo->prepare('SELECT id FROM users WHERE id = ?');
$stmt->execute([$targetId]);
if (!$stmt->fetch()) {
    http_response_code(404);
    exit(json_encode(['error' => 'User not found']));
}

$stmt = $pdo->prepare('UPDATE users SET is_admin = ? WHERE id = ?');
$stmt->execute([$makeAdmin ? 1 : 0, $targetId]);

echo json_encode(['userId' => $targetId, 'isAdmin' => $makeAdmin]);
