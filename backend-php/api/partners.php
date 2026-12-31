<?php
declare(strict_types=1);

require_once __DIR__ . '/../config.php';
applyCorsHeaders();

$pdo = getDb();
$currentUser = getAuthenticatedUser($pdo);
$excludeId = $currentUser ? (int) $currentUser['id'] : 1;

function buildPartnerPayload(PDO $pdo, array $row): array
{
    $cStmt = $pdo->prepare(
        'SELECT c.code, c.name, c.topics_json, uc.needs_help, uc.can_help, uc.is_primary
         FROM user_courses uc
         INNER JOIN courses c ON c.id = uc.course_id
         WHERE uc.user_id = :uid
         ORDER BY uc.is_primary DESC, c.code ASC'
    );
    $cStmt->execute([':uid' => (int) $row['id']]);
    $courseRows = $cStmt->fetchAll();

    $courses = [];
    $topics = [];
    $sharedCourses = [];
    $primaryCode = 'CS 201';
    $primaryName = 'Data Structures';

    foreach ($courseRows as $idx => $cr) {
        if ($idx === 0) {
            $primaryCode = $cr['code'];
            $primaryName = $cr['name'];
        }
        $courses[] = $cr['code'];
        $courseTopics = json_decode($cr['topics_json'] ?? '[]', true) ?: [];
        foreach ($courseTopics as $t) {
            if (!in_array($t, $topics, true)) {
                $topics[] = $t;
            }
        }
        $sharedCourses[] = [
            'code' => $cr['code'],
            'name' => $cr['name'],
            'needsHelp' => $cr['needs_help'] ?: 'Practice problems',
            'canHelp' => $cr['can_help'] ?: 'Concept review',
        ];
    }

    $aStmt = $pdo->prepare(
        'SELECT day_short, date_num, time_range
         FROM user_availability
         WHERE user_id = :uid AND is_available = 1'
    );
    $aStmt->execute([':uid' => (int) $row['id']]);
    $availRows = $aStmt->fetchAll();

    $byDay = [];
    foreach ($availRows as $ar) {
        if (!isset($byDay[$ar['day_short']])) {
            $byDay[$ar['day_short']] = $ar['time_range'];
        }
    }

    $daysMeta = [
        ['MON', '23'],
        ['TUE', '24'],
        ['WED', '25'],
        ['THU', '26'],
        ['FRI', '27'],
    ];
    $weeklyBlocks = [];
    foreach ($daysMeta as [$short, $num]) {
        $range = $byDay[$short] ?? null;
        $weeklyBlocks[] = [
            'dayShort' => $short,
            'dateNum' => $num,
            'timeRange' => $range,
            'note' => $range !== null ? "You're both free" : 'No shared time',
        ];
    }

    $nameParts = preg_split('/\s+/', trim((string) $row['full_name'])) ?: [];
    $firstName = $nameParts[0] ?? $row['full_name'];

    return [
        'id' => $row['slug'],
        'dbId' => (int) $row['id'],
        'name' => $row['full_name'],
        'firstName' => $firstName,
        'year' => $row['year_label'],
        'major' => $row['major'],
        'university' => $row['university'],
        'avatarUrl' => $row['avatar_url'] ?: null,
        'initials' => $row['initials'],
        'avatarBg' => $row['avatar_bg'],
        'avatarText' => $row['avatar_text'],
        'primaryCourseCode' => $primaryCode,
        'primaryCourseName' => $primaryName,
        'courses' => $courses,
        'topics' => $topics,
        'intent' => $row['primary_intent'],
        'bio' => $row['bio_short'],
        'availabilityLabel' => $row['availability_label'],
        'availabilityOrder' => (int) $row['availability_order'],
        'locationMode' => $row['location_mode'],
        'sharedAvailability' => (bool) $row['shared_availability'],
        'quote' => $row['quote_text'] ?: '',
        'studyStyle' => json_decode($row['study_style_json'] ?? '[]', true) ?: [],
        'responseTime' => $row['response_time'],
        'sharedCourses' => $sharedCourses,
        'weeklyBlocks' => $weeklyBlocks,
        'matchScore' => (int) $row['match_score'],
    ];
}

// Single partner profile fetch
$slugParam = trim((string) ($_GET['id'] ?? ''));
if ($slugParam !== '') {
    $stmt = $pdo->prepare('SELECT * FROM users WHERE slug = :slug LIMIT 1');
    $stmt->execute([':slug' => $slugParam]);
    $row = $stmt->fetch();
    if (!$row) {
        jsonResponse(['ok' => false, 'error' => 'Student profile not found.'], 404);
    }
    jsonResponse([
        'ok' => true,
        'partner' => buildPartnerPayload($pdo, $row),
    ]);
}

// List & filter study partners
$stmt = $pdo->prepare('SELECT * FROM users WHERE id != :excludeId ORDER BY match_score DESC, id ASC');
$stmt->execute([':excludeId' => $excludeId]);
$rows = $stmt->fetchAll();

$partners = array_map(static fn(array $r) => buildPartnerPayload($pdo, $r), $rows);

$search = strtolower(trim((string) ($_GET['search'] ?? '')));
$coursesParam = trim((string) ($_GET['courses'] ?? ''));
$coursesFilter = $coursesParam !== '' ? array_filter(array_map('trim', explode(',', $coursesParam))) : [];
$topicFilter = trim((string) ($_GET['topic'] ?? 'All topics'));
$intentsParam = trim((string) ($_GET['intents'] ?? ''));
$intentsFilter = $intentsParam !== '' ? array_filter(array_map('trim', explode(',', $intentsParam))) : [];
$locationFilter = trim((string) ($_GET['location'] ?? 'all'));
$sharedOnly = filter_var($_GET['sharedAvailabilityOnly'] ?? 'false', FILTER_VALIDATE_BOOLEAN);
$sortBy = trim((string) ($_GET['sortBy'] ?? 'best'));

$filtered = array_values(array_filter($partners, static function (array $p) use (
    $search,
    $coursesFilter,
    $topicFilter,
    $intentsFilter,
    $locationFilter,
    $sharedOnly
): bool {
    if (!empty($coursesFilter) && empty(array_intersect($p['courses'], $coursesFilter))) {
        return false;
    }
    if ($topicFilter !== '' && $topicFilter !== 'All topics' && !in_array($topicFilter, $p['topics'], true)) {
        return false;
    }
    if (!empty($intentsFilter) && !in_array($p['intent'], $intentsFilter, true)) {
        return false;
    }
    if ($locationFilter === 'campus' && $p['locationMode'] === 'Online') {
        return false;
    }
    if ($locationFilter === 'online' && $p['locationMode'] === 'On campus') {
        return false;
    }
    if ($sharedOnly && !$p['sharedAvailability']) {
        return false;
    }
    if ($search !== '') {
        $hay = strtolower(implode(' ', array_merge([
            $p['name'],
            $p['major'],
            $p['primaryCourseCode'],
            $p['primaryCourseName'],
            $p['bio'],
        ], $p['topics'])));
        if (!str_contains($hay, $search)) {
            return false;
        }
    }
    return true;
}));

if ($sortBy === 'earliest') {
    usort($filtered, static fn($a, $b) => $a['availabilityOrder'] <=> $b['availabilityOrder']);
} elseif ($sortBy === 'courses') {
    usort($filtered, static fn($a, $b) => count($b['sharedCourses']) <=> count($a['sharedCourses']));
} else {
    usort($filtered, static fn($a, $b) => $b['matchScore'] <=> $a['matchScore']);
}

jsonResponse([
    'ok' => true,
    'total' => count($filtered),
    'partners' => $filtered,
]);
