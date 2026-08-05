<?php
// GET /admin/users.php
// Returns every registered user with rolled-up stats for the admin table:
// role, verification, sign-up date, login count + last login, and answer totals.
require_once __DIR__ . '/_bootstrap.php';

requireMethod('GET');
$pdo = getPdo();
requireAdmin($pdo);

$sql = '
    SELECT
        u.id,
        u.username,
        u.email,
        u.email_verified,
        u.is_admin,
        u.created_at,
        (SELECT COUNT(*) FROM login_events le WHERE le.user_id = u.id)                          AS login_count,
        (SELECT MAX(le.created_at) FROM login_events le WHERE le.user_id = u.id)                 AS last_login,
        (SELECT COUNT(*) FROM answer_events ae WHERE ae.user_id = u.id)                          AS answers_total,
        (SELECT COUNT(*) FROM answer_events ae WHERE ae.user_id = u.id AND ae.status = "correct")   AS answers_correct,
        (SELECT COUNT(*) FROM answer_events ae WHERE ae.user_id = u.id AND ae.status = "incorrect") AS answers_incorrect,
        (SELECT COUNT(DISTINCT p.question_url) FROM progress p WHERE p.user_id = u.id)           AS questions_seen
    FROM users u
    ORDER BY u.created_at DESC
';

$rows = $pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);

$users = array_map(function (array $r): array {
    $total = (int) $r['answers_total'];
    $correct = (int) $r['answers_correct'];
    return [
        'id'              => (int) $r['id'],
        'username'        => $r['username'],
        'email'           => $r['email'],
        'emailVerified'   => (bool) (int) $r['email_verified'],
        'isAdmin'         => (bool) (int) $r['is_admin'],
        'createdAt'       => $r['created_at'],
        'loginCount'      => (int) $r['login_count'],
        'lastLogin'       => $r['last_login'],
        'answersTotal'    => $total,
        'answersCorrect'  => $correct,
        'answersIncorrect'=> (int) $r['answers_incorrect'],
        'questionsSeen'   => (int) $r['questions_seen'],
        'accuracy'        => $total > 0 ? round($correct / $total, 4) : null,
    ];
}, $rows);

echo json_encode(['users' => $users]);
