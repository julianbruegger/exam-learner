<?php
require_once __DIR__ . '/_bootstrap.php';

requireMethod('POST');
$userId = requireUserId();

$data = json_decode(file_get_contents('php://input'), true);
$exam = trim($data['exam'] ?? '');

if ($exam === '') {
    http_response_code(400);
    exit(json_encode(['error' => 'Invalid input']));
}

$pdo = getPdo();
$stmt = $pdo->prepare('DELETE FROM progress WHERE user_id = ? AND exam_code = ?');
$stmt->execute([$userId, $exam]);

echo json_encode(['ok' => true]);
