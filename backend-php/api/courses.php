<?php
declare(strict_types=1);

require_once __DIR__ . '/../config.php';
applyCorsHeaders();

$pdo = getDb();

$stmt = $pdo->query('SELECT id, code, name, topics_json FROM courses ORDER BY id ASC');
$rows = $stmt->fetchAll();

$courses = [];
$allTopics = ['All topics'];

foreach ($rows as $row) {
    $topics = json_decode($row['topics_json'] ?? '[]', true) ?: [];
    foreach ($topics as $t) {
        if (!in_array($t, $allTopics, true)) {
            $allTopics[] = $t;
        }
    }
    $courses[] = [
        'id' => (int) $row['id'],
        'code' => $row['code'],
        'label' => "{$row['code']} · {$row['name']}",
        'shortName' => $row['name'],
        'topics' => $topics,
    ];
}

jsonResponse([
    'ok' => true,
    'courses' => $courses,
    'topics' => $allTopics,
]);
