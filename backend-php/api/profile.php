<?php
declare(strict_types=1);

require_once __DIR__ . '/../config.php';
applyCorsHeaders();

$pdo = getDb();
$user = requireAuth($pdo);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    jsonResponse([
        'ok' => true,
        'user' => formatUserProfile($pdo, $user),
    ]);
}

if (!in_array($method, ['POST', 'PUT', 'PATCH'], true)) {
    jsonResponse(['ok' => false, 'error' => 'Method not allowed.'], 405);
}

$body = getJsonBody();

$allowedIntents = ['Learn together', 'Get help', 'Offer help'];
$allowedGoals = ['Prepare for exams', 'Practice problem sets', 'Build a routine'];
$allowedDays = [
    'MON' => '23',
    'TUE' => '24',
    'WED' => '25',
    'THU' => '26',
    'FRI' => '27',
];
$allowedSlots = [
    'morning' => '9:00 AM–12:00 PM',
    'afternoon' => '1:00–5:00 PM',
];

$semester = trim((string) ($body['semester'] ?? $user['semester']));
$degreeProgram = trim((string) ($body['degreeProgram'] ?? $user['degree_program']));
$intent = (string) ($body['intent'] ?? $user['primary_intent']);
if (!in_array($intent, $allowedIntents, true)) {
    $intent = 'Learn together';
}

$goalsRaw = is_array($body['goals'] ?? null) ? $body['goals'] : [];
$goals = array_values(array_intersect($goalsRaw, $allowedGoals));
if (empty($goals)) {
    $goals = ['Prepare for exams'];
}

$courseCodesRaw = is_array($body['courses'] ?? null) ? $body['courses'] : [];
$courseCodes = array_values(array_unique(array_filter(array_map(
    static fn($c) => is_string($c) ? strtoupper(trim($c)) : '',
    $courseCodesRaw
))));

$availabilityRaw = is_array($body['availability'] ?? null) ? $body['availability'] : [];

$pdo->beginTransaction();
try {
    $upd = $pdo->prepare(
        'UPDATE users
         SET semester = :semester,
             degree_program = :degree,
             primary_intent = :intent,
             study_goals_json = :goals,
             profile_completed = 1
         WHERE id = :uid'
    );
    $upd->execute([
        ':semester' => mb_substr($semester, 0, 40),
        ':degree' => mb_substr($degreeProgram, 0, 120),
        ':intent' => $intent,
        ':goals' => json_encode($goals),
        ':uid' => (int) $user['id'],
    ]);

    if (!empty($courseCodes)) {
        $delCourses = $pdo->prepare('DELETE FROM user_courses WHERE user_id = :uid');
        $delCourses->execute([':uid' => (int) $user['id']]);

        $findCourse = $pdo->prepare('SELECT id FROM courses WHERE UPPER(code) = :code LIMIT 1');
        $insCourse = $pdo->prepare(
            'INSERT INTO user_courses (user_id, course_id, needs_help, can_help, is_primary)
             VALUES (:uid, :cid, :needs, :can, :primary)'
        );

        foreach ($courseCodes as $idx => $code) {
            $findCourse->execute([':code' => $code]);
            $courseRow = $findCourse->fetch();
            if ($courseRow) {
                $insCourse->execute([
                    ':uid' => (int) $user['id'],
                    ':cid' => (int) $courseRow['id'],
                    ':needs' => '',
                    ':can' => '',
                    ':primary' => $idx === 0 ? 1 : 0,
                ]);
            }
        }
    }

    $delAvail = $pdo->prepare('DELETE FROM user_availability WHERE user_id = :uid');
    $delAvail->execute([':uid' => (int) $user['id']]);

    $insAvail = $pdo->prepare(
        'INSERT INTO user_availability (user_id, day_short, date_num, slot_key, time_range, is_available)
         VALUES (:uid, :day, :dnum, :slot, :range, 1)'
    );

    foreach ($availabilityRaw as $item) {
        if (!is_array($item)) {
            continue;
        }
        $day = strtoupper(trim((string) ($item['dayShort'] ?? '')));
        $slot = strtolower(trim((string) ($item['slotKey'] ?? '')));
        if (!isset($allowedDays[$day]) || !isset($allowedSlots[$slot])) {
            continue;
        }
        $insAvail->execute([
            ':uid' => (int) $user['id'],
            ':day' => $day,
            ':dnum' => $allowedDays[$day],
            ':slot' => $slot,
            ':range' => $allowedSlots[$slot],
        ]);
    }

    $pdo->commit();

    $freshStmt = $pdo->prepare('SELECT * FROM users WHERE id = :id LIMIT 1');
    $freshStmt->execute([':id' => (int) $user['id']]);
    $freshUser = $freshStmt->fetch();

    jsonResponse([
        'ok' => true,
        'user' => formatUserProfile($pdo, $freshUser),
    ]);
} catch (Throwable $e) {
    $pdo->rollBack();
    error_log('Profile update error: ' . $e->getMessage());
    jsonResponse(['ok' => false, 'error' => 'Could not save your study profile.'], 500);
}
