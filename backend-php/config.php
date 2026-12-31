<?php
declare(strict_types=1);

/**
 * StudyCircle Shared Config, MySQL PDO Connection, CORS & Auth Helpers
 * Compatible with PHP 8.0+ on XAMPP.
 */

// Load optional backend-php/.env file
$envFile = __DIR__ . '/.env';
if (is_readable($envFile)) {
    $lines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines !== false) {
        foreach ($lines as $line) {
            $trimmed = trim($line);
            if ($trimmed === '' || str_starts_with($trimmed, '#')) {
                continue;
            }
            $pos = strpos($trimmed, '=');
            if ($pos === false) {
                continue;
            }
            $key = trim(substr($trimmed, 0, $pos));
            $val = trim(substr($trimmed, $pos + 1));
            $val = trim($val, "\"'");
            if ($key !== '' && getenv($key) === false) {
                putenv("{$key}={$val}");
            }
        }
    }
}

function getEnvSetting(string $key, string $default = ''): string
{
    $value = getenv($key);
    return ($value === false) ? $default : $value;
}

function applyCorsHeaders(): void
{
    $allowedRaw = getEnvSetting(
        'ALLOWED_ORIGINS',
        'http://localhost:3000,http://localhost:5173,http://127.0.0.1:3000,http://localhost'
    );
    $allowed = array_filter(array_map('trim', explode(',', $allowedRaw)));
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';

    if ($origin !== '' && in_array($origin, $allowed, true)) {
        header("Access-Control-Allow-Origin: {$origin}");
        header('Vary: Origin');
    }

    header('Access-Control-Allow-Headers: Content-Type, Authorization');
    header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');

    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

function jsonResponse(array $payload, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function getJsonBody(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function getDb(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host = getEnvSetting('DB_HOST', '127.0.0.1');
    $port = getEnvSetting('DB_PORT', '3306');
    $dbName = getEnvSetting('DB_NAME', 'studycircle');
    $dbUser = getEnvSetting('DB_USER', 'root');
    $dbPass = getEnvSetting('DB_PASS', '');

    $dsn = "mysql:host={$host};port={$port};dbname={$dbName};charset=utf8mb4";
    try {
        $pdo = new PDO($dsn, $dbUser, $dbPass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    } catch (PDOException $e) {
        error_log('StudyCircle DB connection failed: ' . $e->getMessage());
        jsonResponse([
            'ok' => false,
            'error' => 'Could not connect to MySQL database. Make sure MySQL is started in XAMPP and database.sql is imported.',
        ], 500);
    }

    return $pdo;
}

function getBearerToken(): ?string
{
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if ($header === '' && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        foreach ($headers as $k => $v) {
            if (strtolower($k) === 'authorization') {
                $header = $v;
                break;
            }
        }
    }
    if (preg_match('/^Bearer\s+(\S+)$/i', trim($header), $matches)) {
        return $matches[1];
    }
    return null;
}

function createSessionToken(PDO $pdo, int $userId): string
{
    $rawToken = bin2hex(random_bytes(32));
    $tokenHash = hash('sha256', $rawToken);
    $expiresAt = date('Y-m-d H:i:s', time() + (60 * 60 * 24 * 7)); // 7 days

    $stmt = $pdo->prepare(
        'INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES (:uid, :hash, :exp)'
    );
    $stmt->execute([
        ':uid' => $userId,
        ':hash' => $tokenHash,
        ':exp' => $expiresAt,
    ]);

    return $rawToken;
}

function getAuthenticatedUser(PDO $pdo): ?array
{
    $token = getBearerToken();
    if ($token === null) {
        return null;
    }

    $tokenHash = hash('sha256', $token);
    $stmt = $pdo->prepare(
        'SELECT u.*
         FROM user_sessions s
         INNER JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = :hash AND s.expires_at > NOW()
         LIMIT 1'
    );
    $stmt->execute([':hash' => $tokenHash]);
    $user = $stmt->fetch();

    return $user ?: null;
}

function requireAuth(PDO $pdo): array
{
    $user = getAuthenticatedUser($pdo);
    if ($user === null) {
        jsonResponse([
            'ok' => false,
            'error' => 'Authentication required. Please sign in again.',
        ], 401);
    }
    return $user;
}

function formatUserProfile(PDO $pdo, array $row): array
{
    $stmt = $pdo->prepare(
        'SELECT c.code, c.name, uc.needs_help, uc.can_help, uc.is_primary
         FROM user_courses uc
         INNER JOIN courses c ON c.id = uc.course_id
         WHERE uc.user_id = :uid
         ORDER BY uc.is_primary DESC, c.code ASC'
    );
    $stmt->execute([':uid' => $row['id']]);
    $courses = $stmt->fetchAll();

    $availStmt = $pdo->prepare(
        'SELECT day_short, date_num, slot_key, time_range, is_available
         FROM user_availability
         WHERE user_id = :uid AND is_available = 1'
    );
    $availStmt->execute([':uid' => $row['id']]);
    $availability = $availStmt->fetchAll();

    return [
        'id' => (int) $row['id'],
        'slug' => $row['slug'],
        'fullName' => $row['full_name'],
        'email' => $row['email'],
        'university' => $row['university'],
        'year' => $row['year_label'],
        'major' => $row['major'],
        'semester' => $row['semester'],
        'degreeProgram' => $row['degree_program'],
        'intent' => $row['primary_intent'],
        'locationMode' => $row['location_mode'],
        'goals' => json_decode($row['study_goals_json'] ?? '[]', true) ?: [],
        'studyStyle' => json_decode($row['study_style_json'] ?? '[]', true) ?: [],
        'profileCompleted' => (bool) $row['profile_completed'],
        'isVerified' => (bool) $row['is_verified'],
        'courses' => array_map(static fn(array $c) => [
            'code' => $c['code'],
            'name' => $c['name'],
            'needsHelp' => $c['needs_help'],
            'canHelp' => $c['can_help'],
            'isPrimary' => (bool) $c['is_primary'],
        ], $courses),
        'availability' => array_map(static fn(array $a) => [
            'dayShort' => $a['day_short'],
            'dateNum' => $a['date_num'],
            'slotKey' => $a['slot_key'],
            'timeRange' => $a['time_range'],
            'isAvailable' => (bool) $a['is_available'],
        ], $availability),
    ];
}

function makeSlug(string $text): string
{
    $slug = strtolower(trim($text));
    $slug = preg_replace('/[^a-z0-9]+/', '-', $slug) ?? 'student';
    return trim($slug, '-') ?: 'student';
}

function makeInitials(string $fullName): string
{
    $parts = preg_split('/\s+/', trim($fullName)) ?: [];
    $first = isset($parts[0]) ? strtoupper(substr($parts[0], 0, 1)) : 'S';
    $last = isset($parts[1]) ? strtoupper(substr($parts[count($parts) - 1], 0, 1)) : '';
    return $first . $last;
}
