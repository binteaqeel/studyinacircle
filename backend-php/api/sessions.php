<?php
declare(strict_types=1);

require_once __DIR__ . '/../config.php';
applyCorsHeaders();

$pdo = getDb();
$user = requireAuth($pdo);
$uid = (int) $user['id'];
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

function formatSessionRow(array $row, int $currentUserId): array
{
    $isSender = ((int) $row['sender_id'] === $currentUserId);
    $partnerName = $isSender ? $row['recipient_name'] : $row['sender_name'];
    $partnerSlug = $isSender ? $row['recipient_slug'] : $row['sender_slug'];
    $partnerAvatar = $isSender ? $row['recipient_avatar'] : $row['sender_avatar'];
    $partnerInitials = $isSender ? $row['recipient_initials'] : $row['sender_initials'];
    $partnerBg = $isSender ? $row['recipient_bg'] : $row['sender_bg'];
    $partnerText = $isSender ? $row['recipient_text'] : $row['sender_text'];

    return [
        'id' => (int) $row['id'],
        'direction' => $isSender ? 'sent' : 'incoming',
        'partnerId' => $partnerSlug,
        'partnerName' => $partnerName,
        'partnerAvatarUrl' => $partnerAvatar ?: null,
        'partnerInitials' => $partnerInitials,
        'partnerAvatarBg' => $partnerBg,
        'partnerAvatarText' => $partnerText,
        'courseCode' => $row['course_code'],
        'courseName' => $row['course_name'],
        'targetTopic' => $row['target_topic'],
        'title' => $row['title'],
        'agenda' => $row['agenda'],
        'date' => $row['session_date'],
        'startTime' => $row['start_time'],
        'endTime' => $row['end_time'],
        'durationMinutes' => (int) $row['duration_minutes'],
        'locationType' => $row['location_type'],
        'locationDetail' => $row['location_detail'],
        'status' => $row['status'],
        'createdAt' => $row['created_at'],
    ];
}

function fetchSessionWithJoins(PDO $pdo, int $sessionId): ?array
{
    $stmt = $pdo->prepare(
        'SELECT ss.*,
                c.code AS course_code, c.name AS course_name,
                su.slug AS sender_slug, su.full_name AS sender_name, su.avatar_url AS sender_avatar,
                su.initials AS sender_initials, su.avatar_bg AS sender_bg, su.avatar_text AS sender_text,
                ru.slug AS recipient_slug, ru.full_name AS recipient_name, ru.avatar_url AS recipient_avatar,
                ru.initials AS recipient_initials, ru.avatar_bg AS recipient_bg, ru.avatar_text AS recipient_text
         FROM study_sessions ss
         INNER JOIN courses c ON c.id = ss.course_id
         INNER JOIN users su ON su.id = ss.sender_id
         INNER JOIN users ru ON ru.id = ss.recipient_id
         WHERE ss.id = :id
         LIMIT 1'
    );
    $stmt->execute([':id' => $sessionId]);
    $row = $stmt->fetch();
    return $row ?: null;
}

if ($method === 'GET') {
    $stmt = $pdo->prepare(
        'SELECT ss.*,
                c.code AS course_code, c.name AS course_name,
                su.slug AS sender_slug, su.full_name AS sender_name, su.avatar_url AS sender_avatar,
                su.initials AS sender_initials, su.avatar_bg AS sender_bg, su.avatar_text AS sender_text,
                ru.slug AS recipient_slug, ru.full_name AS recipient_name, ru.avatar_url AS recipient_avatar,
                ru.initials AS recipient_initials, ru.avatar_bg AS recipient_bg, ru.avatar_text AS recipient_text
         FROM study_sessions ss
         INNER JOIN courses c ON c.id = ss.course_id
         INNER JOIN users su ON su.id = ss.sender_id
         INNER JOIN users ru ON ru.id = ss.recipient_id
         WHERE ss.sender_id = :uid1 OR ss.recipient_id = :uid2
         ORDER BY ss.session_date ASC, ss.created_at DESC'
    );
    $stmt->execute([':uid1' => $uid, ':uid2' => $uid]);
    $rows = $stmt->fetchAll();

    $incoming = [];
    $sent = [];
    $upcoming = [];
    $history = [];

    foreach ($rows as $row) {
        $formatted = formatSessionRow($row, $uid);
        $status = $row['status'];
        $isSender = ((int) $row['sender_id'] === $uid);

        if ($status === 'completed') {
            $history[] = $formatted;
        } elseif ($status === 'accepted') {
            $upcoming[] = $formatted;
        } elseif ($status === 'pending' || $status === 'rescheduled') {
            if ($isSender) {
                $sent[] = $formatted;
            } else {
                $incoming[] = $formatted;
            }
        }
    }

    // History newest first
    usort($history, static fn($a, $b) => strcmp($b['date'], $a['date']));

    jsonResponse([
        'ok' => true,
        'incoming' => $incoming,
        'sent' => $sent,
        'upcoming' => $upcoming,
        'history' => $history,
    ]);
}

if ($method === 'POST') {
    $body = getJsonBody();

    $partnerSlug = trim((string) ($body['partnerId'] ?? ''));
    $courseCode = strtoupper(trim((string) ($body['courseCode'] ?? 'CS 201')));
    $targetTopic = trim((string) ($body['targetTopic'] ?? 'General review'));
    $title = trim((string) ($body['title'] ?? ''));
    $agenda = trim((string) ($body['agenda'] ?? ''));
    $sessionDate = trim((string) ($body['date'] ?? ''));
    $startTime = trim((string) ($body['startTime'] ?? '2:00 PM'));
    $endTime = trim((string) ($body['endTime'] ?? '3:30 PM'));
    $durationMinutes = max(15, min(360, (int) ($body['durationMinutes'] ?? 90)));
    $locationType = (string) ($body['locationType'] ?? 'On campus');
    $locationDetail = trim((string) ($body['locationDetail'] ?? 'Main Library'));

    if (!in_array($locationType, ['On campus', 'Online'], true)) {
        $locationType = 'On campus';
    }
    if ($partnerSlug === '' || $title === '' || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $sessionDate)) {
        jsonResponse(['ok' => false, 'error' => 'Please fill in partner, session title, and a valid date.'], 400);
    }

    $partnerStmt = $pdo->prepare('SELECT id FROM users WHERE slug = :slug LIMIT 1');
    $partnerStmt->execute([':slug' => $partnerSlug]);
    $partner = $partnerStmt->fetch();
    if (!$partner) {
        jsonResponse(['ok' => false, 'error' => 'Selected study partner not found.'], 404);
    }
    $recipientId = (int) $partner['id'];
    if ($recipientId === $uid) {
        jsonResponse(['ok' => false, 'error' => 'You cannot send a study proposal to yourself.'], 400);
    }

    $courseStmt = $pdo->prepare('SELECT id FROM courses WHERE UPPER(code) = :code LIMIT 1');
    $courseStmt->execute([':code' => $courseCode]);
    $course = $courseStmt->fetch();
    if (!$course) {
        jsonResponse(['ok' => false, 'error' => 'Selected course not found.'], 404);
    }

    $ins = $pdo->prepare(
        'INSERT INTO study_sessions (
            sender_id, recipient_id, course_id, target_topic, title, agenda,
            session_date, start_time, end_time, duration_minutes,
            location_type, location_detail, status
        ) VALUES (
            :sender, :recipient, :course, :topic, :title, :agenda,
            :sdate, :start, :end, :dur,
            :ltype, :ldetail, :status
        )'
    );
    $ins->execute([
        ':sender' => $uid,
        ':recipient' => $recipientId,
        ':course' => (int) $course['id'],
        ':topic' => mb_substr($targetTopic, 0, 120),
        ':title' => mb_substr($title, 0, 180),
        ':agenda' => mb_substr($agenda, 0, 2000),
        ':sdate' => $sessionDate,
        ':start' => mb_substr($startTime, 0, 20),
        ':end' => mb_substr($endTime, 0, 20),
        ':dur' => $durationMinutes,
        ':ltype' => $locationType,
        ':ldetail' => mb_substr($locationDetail, 0, 180),
        ':status' => 'pending',
    ]);

    $newId = (int) $pdo->lastInsertId();
    $created = fetchSessionWithJoins($pdo, $newId);

    jsonResponse([
        'ok' => true,
        'session' => $created ? formatSessionRow($created, $uid) : null,
    ], 201);
}

if (in_array($method, ['PATCH', 'PUT'], true)) {
    $body = getJsonBody();
    $sessionId = (int) ($body['id'] ?? $_GET['id'] ?? 0);
    $action = strtolower(trim((string) ($body['action'] ?? '')));

    if ($sessionId <= 0) {
        jsonResponse(['ok' => false, 'error' => 'Invalid session ID.'], 400);
    }

    $stmt = $pdo->prepare('SELECT * FROM study_sessions WHERE id = :id LIMIT 1');
    $stmt->execute([':id' => $sessionId]);
    $existing = $stmt->fetch();

    if (!$existing) {
        jsonResponse(['ok' => false, 'error' => 'Study session not found.'], 404);
    }

    $isSender = ((int) $existing['sender_id'] === $uid);
    $isRecipient = ((int) $existing['recipient_id'] === $uid);

    if (!$isSender && !$isRecipient) {
        jsonResponse(['ok' => false, 'error' => 'You do not have permission to modify this session.'], 403);
    }

    if ($action === 'accept' && $isRecipient) {
        $upd = $pdo->prepare('UPDATE study_sessions SET status = "accepted" WHERE id = :id');
        $upd->execute([':id' => $sessionId]);
    } elseif ($action === 'decline' && $isRecipient) {
        $upd = $pdo->prepare('UPDATE study_sessions SET status = "declined" WHERE id = :id');
        $upd->execute([':id' => $sessionId]);
    } elseif ($action === 'reschedule') {
        $newDate = trim((string) ($body['date'] ?? $existing['session_date']));
        $newStart = trim((string) ($body['startTime'] ?? $existing['start_time']));
        $newEnd = trim((string) ($body['endTime'] ?? $existing['end_time']));
        $newLocation = trim((string) ($body['locationDetail'] ?? $existing['location_detail']));

        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $newDate)) {
            jsonResponse(['ok' => false, 'error' => 'Please provide a valid date (YYYY-MM-DD).'], 400);
        }

        $upd = $pdo->prepare(
            'UPDATE study_sessions
             SET session_date = :sdate, start_time = :start, end_time = :end,
                 location_detail = :loc, status = "rescheduled"
             WHERE id = :id'
        );
        $upd->execute([
            ':sdate' => $newDate,
            ':start' => mb_substr($newStart, 0, 20),
            ':end' => mb_substr($newEnd, 0, 20),
            ':loc' => mb_substr($newLocation, 0, 180),
            ':id' => $sessionId,
        ]);
    } elseif ($action === 'complete') {
        $upd = $pdo->prepare('UPDATE study_sessions SET status = "completed" WHERE id = :id');
        $upd->execute([':id' => $sessionId]);
    } else {
        jsonResponse(['ok' => false, 'error' => 'Action not allowed for your role on this session.'], 403);
    }

    $updated = fetchSessionWithJoins($pdo, $sessionId);
    jsonResponse([
        'ok' => true,
        'session' => $updated ? formatSessionRow($updated, $uid) : null,
    ]);
}

if ($method === 'DELETE') {
    $sessionId = (int) ($_GET['id'] ?? 0);
    if ($sessionId <= 0) {
        jsonResponse(['ok' => false, 'error' => 'Invalid session ID.'], 400);
    }

    $stmt = $pdo->prepare('SELECT sender_id FROM study_sessions WHERE id = :id LIMIT 1');
    $stmt->execute([':id' => $sessionId]);
    $existing = $stmt->fetch();

    if (!$existing) {
        jsonResponse(['ok' => false, 'error' => 'Study session not found.'], 404);
    }
    if ((int) $existing['sender_id'] !== $uid) {
        jsonResponse(['ok' => false, 'error' => 'Only the sender can cancel this request.'], 403);
    }

    $del = $pdo->prepare('DELETE FROM study_sessions WHERE id = :id AND sender_id = :uid');
    $del->execute([':id' => $sessionId, ':uid' => $uid]);

    jsonResponse(['ok' => true]);
}

jsonResponse(['ok' => false, 'error' => 'Method not allowed.'], 405);
