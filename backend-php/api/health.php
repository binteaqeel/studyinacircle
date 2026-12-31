<?php
declare(strict_types=1);

require_once __DIR__ . '/../config.php';
applyCorsHeaders();

$pdo = getDb();

try {
    $counts = [];
    foreach (['users', 'courses', 'user_courses', 'user_availability', 'study_sessions'] as $table) {
        $stmt = $pdo->query("SELECT COUNT(*) AS total FROM `{$table}`");
        $counts[$table] = (int) ($stmt->fetch()['total'] ?? 0);
    }

    jsonResponse([
        'ok' => true,
        'service' => 'StudyCircle PHP + MySQL API',
        'database' => getEnvSetting('DB_NAME', 'studycircle'),
        'tables' => $counts,
    ]);
} catch (Throwable $e) {
    error_log('Health check error: ' . $e->getMessage());
    jsonResponse([
        'ok' => false,
        'error' => 'Database tables not found. Please import backend-php/database.sql in phpMyAdmin.',
    ], 500);
}
