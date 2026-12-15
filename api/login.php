<?php
declare(strict_types=1);

session_start();
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../config/database.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'message' => 'Faqat POST so‘rov ruxsat etilgan.']);
    exit;
}

$raw = json_decode(file_get_contents('php://input'), true);
$username = trim($raw['username'] ?? $_POST['username'] ?? '');
$password = $raw['password'] ?? $_POST['password'] ?? '';

if ($username === '' || $password === '') {
    http_response_code(400);
    echo json_encode(['ok' => false, 'message' => 'Login va parol majburiy.']);
    exit;
}

$stmt = $pdo->prepare('SELECT id, full_name, username, password_hash, role FROM users WHERE username = :username LIMIT 1');
$stmt->execute(['username' => $username]);
$user = $stmt->fetch();

if (!$user || !password_verify($password, $user['password_hash'])) {
    http_response_code(401);
    echo json_encode(['ok' => false, 'message' => 'Login yoki parol noto‘g‘ri.']);
    exit;
}

session_regenerate_id(true);
$_SESSION['user_id'] = (int)$user['id'];
$_SESSION['full_name'] = $user['full_name'];
$_SESSION['role'] = $user['role'];

echo json_encode([
    'ok' => true,
    'redirect' => '/dashboard.php',
    'user' => [
        'id' => (int)$user['id'],
        'full_name' => $user['full_name'],
        'role' => $user['role'],
    ],
]);