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

// Log graded answers to the event history that powers the admin dashboard's
// learning curve and per-question failure counts. Only correct/incorrect are
// real answers; 'flagged'/'unseen' are bookkeeping and are skipped.
if ($status === 'correct' || $status === 'incorrect') {
    try {
        $pdo->prepare('INSERT INTO answer_events (user_id, exam_code, question_url, status) VALUES (?, ?, ?, ?)')
            ->execute([$userId, $exam, $url, $status]);
    } catch (Throwable $e) {
        error_log('answer_events insert failed: ' . $e->getMessage());
    }
}

$stmt = $pdo->prepare('SELECT status, last_answer, attempts FROM progress WHERE user_id = ? AND exam_code = ? AND question_url = ?');
$stmt->execute([$userId, $exam, $url]);
$row = $stmt->fetch(PDO::FETCH_ASSOC);

echo json_encode([
    'status' => $row['status'],
    'lastAnswer' => $row['last_answer'],
    'attempts' => (int) $row['attempts'],
]);
