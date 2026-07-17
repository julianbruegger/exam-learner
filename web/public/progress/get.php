<?php
require_once __DIR__ . '/_bootstrap.php';

$userId = requireUserId();
$pdo = getPdo();

$exam = isset($_GET['exam']) ? trim($_GET['exam']) : null;

if ($exam !== null && $exam !== '') {
    $stmt = $pdo->prepare('SELECT question_url, status, last_answer, attempts FROM progress WHERE user_id = ? AND exam_code = ?');
    $stmt->execute([$userId, $exam]);

    $result = [];
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $result[$row['question_url']] = [
            'status' => $row['status'],
            'lastAnswer' => $row['last_answer'],
            'attempts' => (int) $row['attempts'],
        ];
    }
    echo json_encode($result, JSON_FORCE_OBJECT);
    exit;
}

$stmt = $pdo->prepare('SELECT exam_code, question_url, status, last_answer, attempts FROM progress WHERE user_id = ?');
$stmt->execute([$userId]);

$result = [];
foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
    if (!isset($result[$row['exam_code']])) {
        $result[$row['exam_code']] = [];
    }
    $result[$row['exam_code']][$row['question_url']] = [
        'status' => $row['status'],
        'lastAnswer' => $row['last_answer'],
        'attempts' => (int) $row['attempts'],
    ];
}
echo json_encode($result, JSON_FORCE_OBJECT);
