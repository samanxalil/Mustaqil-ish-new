<?php
session_set_cookie_params(['httponly' => true, 'samesite' => 'Strict']);
session_start();
header('Content-Type: application/json; charset=utf-8');
function reply($code, $data) { http_response_code($code); echo json_encode($data); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') reply(405, ['ok' => false]);
try {
    require __DIR__ . '/../config/database.php';
    $in = json_decode(file_get_contents('php://input'), true);
    $st = $pdo->prepare('SELECT id, password_hash FROM users WHERE username = ?');
    $st->execute([(string)($in['username'] ?? '')]);
    $user = $st->fetch();
    if (!$user || !password_verify((string)($in['password'] ?? ''), $user['password_hash']))
        reply(401, ['ok' => false, 'message' => 'Login yoki parol noto‘g‘ri.']);
    session_regenerate_id(true);
    $_SESSION['user_id'] = $user['id'];
    reply(200, ['ok' => true]);
} catch (Throwable $e) {
    error_log($e->getMessage());
    reply(500, ['ok' => false, 'message' => 'Bazaga ulanib bo‘lmadi.']);
}