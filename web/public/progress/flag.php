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

$stmt = $pdo->prepare('SELECT status, pre_flag_status, last_answer, attempts FROM progress WHERE user_id = ? AND exam_code = ? AND question_url = ? FOR UPDATE');
$stmt->execute([$userId, $exam, $url]);
$prev = $stmt->fetch(PDO::FETCH_ASSOC) ?: null;

$prevStatus = $prev['status'] ?? 'unseen';
$prevPreFlag = $prev['pre_flag_status'] ?? 'unseen';
$prevAnswer = $prev['last_answer'] ?? '';
$prevAttempts = (int) ($prev['attempts'] ?? 0);

if ($prevStatus === 'flagged') {
    // Unflag: restore the exact grade the question had when it was flagged
    // ('unseen'/'correct'/'incorrect'), never a guess based on last_answer.
    $newStatus = $prevPreFlag;
    $newPreFlag = 'unseen';
} else {
    // Flag: stash the current grade so unflag can put it back.
    $newStatus = 'flagged';
    $newPreFlag = $prevStatus;
}

$stmt = $pdo->prepare('
    INSERT INTO progress (user_id, exam_code, question_url, status, pre_flag_status, last_answer, attempts)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE status = VALUES(status), pre_flag_status = VALUES(pre_flag_status)
');
$stmt->execute([$userId, $exam, $url, $newStatus, $newPreFlag, $prevAnswer, $prevAttempts]);

$pdo->commit();

echo json_encode([
    'status' => $newStatus,
    'lastAnswer' => $prevAnswer,
    'attempts' => $prevAttempts,
]);
