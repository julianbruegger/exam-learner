<?php
// GET /admin/user.php?id=<userId>
// Deep-dive for a single user: profile, recent login history, a day-by-day
// learning curve (answers + accuracy over time), a per-exam breakdown, and the
// questions they failed most often.
require_once __DIR__ . '/_bootstrap.php';

requireMethod('GET');
$pdo = getPdo();
requireAdmin($pdo);

$id = isset($_GET['id']) ? (int) $_GET['id'] : 0;
if ($id <= 0) {
    http_response_code(400);
    exit(json_encode(['error' => 'Missing or invalid id']));
}

$stmt = $pdo->prepare(
    'SELECT id, username, email, email_verified, is_admin, created_at FROM users WHERE id = ?'
);
$stmt->execute([$id]);
$user = $stmt->fetch(PDO::FETCH_ASSOC);
if (!$user) {
    http_response_code(404);
    exit(json_encode(['error' => 'User not found']));
}

// Recent login history (cap the payload; also expose the total count).
$stmt = $pdo->prepare(
    'SELECT created_at, ip, user_agent FROM login_events WHERE user_id = ? ORDER BY created_at DESC LIMIT 50'
);
$stmt->execute([$id]);
$logins = $stmt->fetchAll(PDO::FETCH_ASSOC);

$stmt = $pdo->prepare('SELECT COUNT(*) FROM login_events WHERE user_id = ?');
$stmt->execute([$id]);
$loginCount = (int) $stmt->fetchColumn();

// Learning curve: per-day answer volume and accuracy.
$stmt = $pdo->prepare('
    SELECT DATE(created_at) AS day,
           COUNT(*) AS total,
           SUM(status = "correct") AS correct
    FROM answer_events
    WHERE user_id = ?
    GROUP BY DATE(created_at)
    ORDER BY day ASC
');
$stmt->execute([$id]);
$curve = array_map(fn ($r) => [
    'day'      => $r['day'],
    'total'    => (int) $r['total'],
    'correct'  => (int) $r['correct'],
    'accuracy' => (int) $r['total'] > 0 ? round((int) $r['correct'] / (int) $r['total'], 4) : null,
], $stmt->fetchAll(PDO::FETCH_ASSOC));

// Per-exam breakdown from current progress state.
$stmt = $pdo->prepare('
    SELECT exam_code,
           COUNT(*) AS seen,
           SUM(status = "correct")   AS correct,
           SUM(status = "incorrect") AS incorrect,
           SUM(status = "flagged")   AS flagged,
           SUM(attempts) AS attempts
    FROM progress
    WHERE user_id = ?
    GROUP BY exam_code
    ORDER BY exam_code ASC
');
$stmt->execute([$id]);
$exams = array_map(fn ($r) => [
    'examCode'  => $r['exam_code'],
    'seen'      => (int) $r['seen'],
    'correct'   => (int) $r['correct'],
    'incorrect' => (int) $r['incorrect'],
    'flagged'   => (int) $r['flagged'],
    'attempts'  => (int) $r['attempts'],
], $stmt->fetchAll(PDO::FETCH_ASSOC));

// Most-failed questions, ranked by number of incorrect answer events.
$stmt = $pdo->prepare('
    SELECT exam_code, question_url, COUNT(*) AS fails
    FROM answer_events
    WHERE user_id = ? AND status = "incorrect"
    GROUP BY exam_code, question_url
    ORDER BY fails DESC, question_url ASC
    LIMIT 20
');
$stmt->execute([$id]);
$failed = array_map(fn ($r) => [
    'examCode'    => $r['exam_code'],
    'questionUrl' => $r['question_url'],
    'fails'       => (int) $r['fails'],
], $stmt->fetchAll(PDO::FETCH_ASSOC));

echo json_encode([
    'user' => [
        'id'            => (int) $user['id'],
        'username'      => $user['username'],
        'email'         => $user['email'],
        'emailVerified' => (bool) (int) $user['email_verified'],
        'isAdmin'       => (bool) (int) $user['is_admin'],
        'createdAt'     => $user['created_at'],
    ],
    'loginCount'    => $loginCount,
    'logins'        => $logins,
    'learningCurve' => $curve,
    'exams'         => $exams,
    'failedQuestions' => $failed,
]);
