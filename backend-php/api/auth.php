<?php
declare(strict_types=1);

require_once __DIR__ . '/../config.php';
applyCorsHeaders();

$pdo = getDb();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$action = strtolower(trim((string) ($_GET['action'] ?? '')));

if ($method === 'GET' && $action === 'me') {
    $user = requireAuth($pdo);
    jsonResponse([
        'ok' => true,
        'user' => formatUserProfile($pdo, $user),
    ]);
}

if ($method !== 'POST') {
    jsonResponse(['ok' => false, 'error' => 'Method not allowed.'], 405);
}

$body = getJsonBody();

if ($action === 'register') {
    $fullName = trim((string) ($body['fullName'] ?? ''));
    $email = strtolower(trim((string) ($body['email'] ?? '')));
    $password = (string) ($body['password'] ?? '');

    if ($fullName === '' || mb_strlen($fullName) > 120) {
        jsonResponse(['ok' => false, 'error' => 'Please enter your full name.'], 400);
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        jsonResponse(['ok' => false, 'error' => 'Please enter a valid university email address.'], 400);
    }
    if (strlen($password) < 8 || !preg_match('/\d/', $password)) {
        jsonResponse(['ok' => false, 'error' => 'Password must be at least 8 characters and include a number.'], 400);
    }

    $exists = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
    $exists->execute([':email' => $email]);
    if ($exists->fetch()) {
        jsonResponse(['ok' => false, 'error' => 'An account with this email already exists. Please sign in instead.'], 409);
    }

    $baseSlug = makeSlug($fullName);
    $slug = $baseSlug;
    $suffix = 1;
    while (true) {
        $check = $pdo->prepare('SELECT id FROM users WHERE slug = :slug LIMIT 1');
        $check->execute([':slug' => $slug]);
        if (!$check->fetch()) {
            break;
        }
        $suffix++;
        $slug = "{$baseSlug}-{$suffix}";
    }

    $passwordHash = password_hash($password, PASSWORD_BCRYPT);
    $initials = makeInitials($fullName);

    $pdo->beginTransaction();
    try {
        $insert = $pdo->prepare(
            'INSERT INTO users (
                slug, full_name, email, password_hash, initials,
                year_label, major, semester, degree_program,
                primary_intent, location_mode, study_goals_json,
                is_verified, profile_completed
            ) VALUES (
                :slug, :name, :email, :hash, :initials,
                :year, :major, :semester, :degree,
                :intent, :location, :goals,
                1, 0
            )'
        );
        $insert->execute([
            ':slug' => $slug,
            ':name' => $fullName,
            ':email' => $email,
            ':hash' => $passwordHash,
            ':initials' => $initials,
            ':year' => '2nd year',
            ':major' => 'Computer Science',
            ':semester' => 'Semester 3',
            ':degree' => 'BSc Computer Science',
            ':intent' => 'Learn together',
            ':location' => 'On campus + online',
            ':goals' => json_encode(['Prepare for exams', 'Practice problem sets']),
        ]);

        $userId = (int) $pdo->lastInsertId();

        // Default enrolled courses matching the setup screen
        $enroll = $pdo->prepare(
            'INSERT INTO user_courses (user_id, course_id, needs_help, can_help, is_primary)
             VALUES (:uid, :cid, :needs, :can, :primary)'
        );
        $enroll->execute([':uid' => $userId, ':cid' => 1, ':needs' => 'Trees & Graphs', ':can' => 'Big O & Complexity', ':primary' => 1]);
        $enroll->execute([':uid' => $userId, ':cid' => 2, ':needs' => 'Eigenvalues', ':can' => 'Matrix operations', ':primary' => 0]);

        // Default weekly availability matching the setup screen
        $avail = $pdo->prepare(
            'INSERT INTO user_availability (user_id, day_short, date_num, slot_key, time_range, is_available)
             VALUES (:uid, :day, :dnum, :slot, :range, 1)'
        );
        $avail->execute([':uid' => $userId, ':day' => 'TUE', ':dnum' => '24', ':slot' => 'afternoon', ':range' => '1:00–5:00 PM']);
        $avail->execute([':uid' => $userId, ':day' => 'THU', ':dnum' => '26', ':slot' => 'afternoon', ':range' => '1:00–5:00 PM']);
        $avail->execute([':uid' => $userId, ':day' => 'FRI', ':dnum' => '27', ':slot' => 'morning', ':range' => '9:00 AM–12:00 PM']);

        $token = createSessionToken($pdo, $userId);
        $pdo->commit();

        $userStmt = $pdo->prepare('SELECT * FROM users WHERE id = :id LIMIT 1');
        $userStmt->execute([':id' => $userId]);
        $newUser = $userStmt->fetch();

        jsonResponse([
            'ok' => true,
            'token' => $token,
            'user' => formatUserProfile($pdo, $newUser),
        ], 201);
    } catch (Throwable $e) {
        $pdo->rollBack();
        error_log('Register error: ' . $e->getMessage());
        jsonResponse(['ok' => false, 'error' => 'Could not create your account.'], 500);
    }
}

if ($action === 'login') {
    $email = strtolower(trim((string) ($body['email'] ?? '')));
    $password = (string) ($body['password'] ?? '');

    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || $password === '') {
        jsonResponse(['ok' => false, 'error' => 'Please enter your university email and password.'], 400);
    }

    $stmt = $pdo->prepare('SELECT * FROM users WHERE email = :email LIMIT 1');
    $stmt->execute([':email' => $email]);
    $user = $stmt->fetch();

    if (!$user || $user['password_hash'] === '' || !password_verify($password, $user['password_hash'])) {
        jsonResponse(['ok' => false, 'error' => 'Invalid email or password. On a fresh XAMPP install, create an account or use University SSO.'], 401);
    }

    $token = createSessionToken($pdo, (int) $user['id']);
    jsonResponse([
        'ok' => true,
        'token' => $token,
        'user' => formatUserProfile($pdo, $user),
    ]);
}

if ($action === 'sso') {
    // Allow demo campus SSO login only from local XAMPP development machine
    $remoteIp = $_SERVER['REMOTE_ADDR'] ?? '';
    $isLocal = in_array($remoteIp, ['127.0.0.1', '::1'], true);
    if (!$isLocal) {
        jsonResponse(['ok' => false, 'error' => 'Demo university SSO is restricted to localhost.'], 403);
    }

    $stmt = $pdo->prepare('SELECT * FROM users WHERE slug = :slug LIMIT 1');
    $stmt->execute([':slug' => 'alex-morgan']);
    $user = $stmt->fetch();
    if (!$user) {
        jsonResponse(['ok' => false, 'error' => 'Demo student record not found. Please import database.sql.'], 404);
    }

    $token = createSessionToken($pdo, (int) $user['id']);
    jsonResponse([
        'ok' => true,
        'token' => $token,
        'user' => formatUserProfile($pdo, $user),
    ]);
}

if ($action === 'logout') {
    $token = getBearerToken();
    if ($token !== null) {
        $stmt = $pdo->prepare('DELETE FROM user_sessions WHERE token_hash = :hash');
        $stmt->execute([':hash' => hash('sha256', $token)]);
    }
    jsonResponse(['ok' => true]);
}

jsonResponse(['ok' => false, 'error' => 'Unknown auth action.'], 400);
