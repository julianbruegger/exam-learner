<?php
require_once __DIR__ . '/_bootstrap.php';

requireMethod('POST');
$userId = requireUserId();

$data = json_decode(file_get_contents('php://input'), true);
$exam = trim($data['exam'] ?? '');
$url = trim($data['url'] ?? '');
$status = $data['status'] ?? '';
$lastAnswer = (string) ($data['lastAnswer'] ?? '');

$validStatuses = ['unseen', 'correct', 'incorrect', 'flagged'];
if ($exam === '' || $url === '' || !in_array($status, $validStatuses, true)) {
    http_response_code(400);
    exit(json_encode(['error' => 'Invalid input']));
}

$pdo = getPdo();
$stmt = $pdo->prepare('
    INSERT INTO progress (user_id, exam_code, question_url, status, last_answer, attempts)
    VALUES (?, ?, ?, ?, ?, 1)
    ON DUPLICATE KEY UPDATE
        status = VALUES(status),
        last_answer = VALUES(last_answer),
        attempts = attempts + 1
');
$stmt->execute([$userId, $exam, $url, $status, $lastAnswer]);

$stmt = $pdo->prepare('SELECT status, last_answer, attempts FROM progress WHERE user_id = ? AND exam_code = ? AND question_url = ?');
$stmt->execute([$userId, $exam, $url]);
$row = $stmt->fetch(PDO::FETCH_ASSOC);

echo json_encode([
    'status' => $row['status'],
    'lastAnswer' => $row['last_answer'],
    'attempts' => (int) $row['attempts'],
]);
