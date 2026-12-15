<?php
// api/movements.php
declare(strict_types=1);

session_start();
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../config/database.php';

if (empty($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['ok' => false, 'message' => 'Avtorizatsiya talab qilinadi.']);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
$productId = (int)($input['product_id'] ?? 0);
$type = $input['movement_type'] ?? '';
$qty = (int)($input['quantity'] ?? 0);
$note = trim($input['note'] ?? '');

if ($productId <= 0 || !in_array($type, ['in', 'out'], true) || $qty <= 0) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'message' => 'Noto‘g‘ri ma’lumot yuborildi.']);
    exit;
}

try {
    $pdo->beginTransaction();

    $stmt = $pdo->prepare('SELECT id, quantity FROM products WHERE id = :id FOR UPDATE');
    $stmt->execute(['id' => $productId]);
    $product = $stmt->fetch();

    if (!$product) {
        $pdo->rollBack();
        http_response_code(404);
        echo json_encode(['ok' => false, 'message' => 'Mahsulot topilmadi.']);
        exit;
    }

    $currentQty = (int)$product['quantity'];
    if ($type === 'out' && $currentQty < $qty) {
        $pdo->rollBack();
        http_response_code(409);
        echo json_encode(['ok' => false, 'message' => 'Omborda yetarli mahsulot yo‘q.']);
        exit;
    }

    $newQty = $type === 'in' ? $currentQty + $qty : $currentQty - $qty;

    $upd = $pdo->prepare('UPDATE products SET quantity = :qty WHERE id = :id');
    $upd->execute(['qty' => $newQty, 'id' => $productId]);

    $ins = $pdo->prepare('
        INSERT INTO stock_movements (product_id, user_id, movement_type, quantity, note)
        VALUES (:product_id, :user_id, :type, :qty, :note)
    ');
    $ins->execute([
        'product_id' => $productId,
        'user_id'    => (int)$_SESSION['user_id'],
        'type'       => $type,
        'qty'        => $qty,
        'note'       => $note !== '' ? $note : null,
    ]);

    $pdo->commit();
    echo json_encode(['ok' => true, 'new_quantity' => $newQty]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    echo json_encode(['ok' => false, 'message' => 'Tranzaksiyada xatolik yuz berdi.']);
}