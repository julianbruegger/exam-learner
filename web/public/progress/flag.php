<?php
require_once __DIR__ . '/_bootstrap.php';

requireMethod('POST');
$userId = requireUserId();

$data = json_decode(file_get_contents('php://input'), true);
$exam = trim($data['exam'] ?? '');
$url = trim($data['url'] ?? '');

if ($exam === '' || $url === '') {
    http_response_code(400);
    exit(json_encode(['error' => 'Invalid input']));
}

$pdo = getPdo();
$pdo->beginTransaction();

$stmt = $pdo->prepare('SELECT status, last_answer, attempts FROM progress WHERE user_id = ? AND exam_code = ? AND question_url = ? FOR UPDATE');
$stmt->execute([$userId, $exam, $url]);
$prev = $stmt->fetch(PDO::FETCH_ASSOC) ?: null;

$prevStatus = $prev['status'] ?? 'unseen';
$prevAnswer = $prev['last_answer'] ?? '';
$prevAttempts = (int) ($prev['attempts'] ?? 0);

$newStatus = $prevStatus === 'flagged' ? ($prevAnswer !== '' ? 'correct' : 'unseen') : 'flagged';

$stmt = $pdo->prepare('
    INSERT INTO progress (user_id, exam_code, question_url, status, last_answer, attempts)
    VALUES (?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE status = VALUES(status)
');
$stmt->execute([$userId, $exam, $url, $newStatus, $prevAnswer, $prevAttempts]);

$pdo->commit();

echo json_encode([
    'status' => $newStatus,
    'lastAnswer' => $prevAnswer,
    'attempts' => $prevAttempts,
]);
