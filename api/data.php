<?php
session_set_cookie_params(['httponly' => true, 'samesite' => 'Strict']);
session_start();
header('Content-Type: application/json; charset=utf-8');
function reply($code, $data) { http_response_code($code); echo json_encode($data, JSON_UNESCAPED_UNICODE); exit; }
function len($s) { return function_exists('mb_strlen') ? mb_strlen((string)$s) : preg_match_all('/./su', (string)$s); }
if (empty($_SESSION['user_id'])) reply(401, ['message' => 'Avval tizimga kiring.']);

try {
    require __DIR__ . '/../config/database.php';

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $pdo->exec('UPDATE products SET uid = UUID() WHERE uid IS NULL');
        $rows = $pdo->query('SELECT p.uid AS id, p.sku AS code, p.name, COALESCE(c.name, "") AS category,
                p.sale_price AS price, p.quantity, p.min_stock AS minimum, p.note, p.lots, p.purchase_price
            FROM products p LEFT JOIN categories c ON c.id = p.category_id ORDER BY p.name')->fetchAll();
        $products = [];
        foreach ($rows as $r) {
            $lots = $r['lots'] ? json_decode($r['lots'], true) : null;
            if ($lots === null) {
                $lots = $r['quantity'] > 0 ? [['remaining' => (int)$r['quantity'], 'unitCost' => (int)$r['purchase_price']]] : [];
            }
            $products[] = ['id' => $r['id'], 'code' => $r['code'], 'name' => $r['name'], 'category' => $r['category'],
                'price' => (int)$r['price'], 'quantity' => (int)$r['quantity'], 'minimum' => (int)$r['minimum'],
                'note' => $r['note'], 'lots' => $lots];
        }
        $moves = $pdo->query('SELECT COALESCE(m.uid, CONCAT("m", m.id)) AS id, p.uid AS productId, m.movement_type AS type,
                m.reason, m.quantity, COALESCE(m.move_date, DATE(m.created_at)) AS date, m.unit_price AS unitPrice,
                m.cost_total AS costTotal, COALESCE(m.balance, 0) AS balance, m.supplier, COALESCE(m.note, "") AS note
            FROM stock_movements m JOIN products p ON p.id = m.product_id
            WHERE m.movement_type IN ("in", "out") ORDER BY m.id')->fetchAll();
        foreach ($moves as &$m) {
            foreach (['quantity', 'costTotal', 'balance'] as $k) $m[$k] = (int)$m[$k];
            if ($m['unitPrice'] !== null) $m['unitPrice'] = (int)$m['unitPrice'];
        }
        reply(200, ['products' => $products, 'moves' => $moves]);
    }

    if ($_SERVER['REQUEST_METHOD'] !== 'POST') reply(405, ['message' => 'Ruxsat yo‘q.']);
    if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) reply(415, ['message' => 'JSON kerak.']);
    $in = json_decode(file_get_contents('php://input'), true);
    $p = $in['product'] ?? null;
    $m = $in['move'] ?? null;
    if (!is_array($p) || !($p['quantity'] >= 0) || !($p['price'] >= 1)
        || strlen($p['code']) > 50 || len($p['name']) > 150 || len($p['category']) > 100
        || len($p['note']) > 160 || ($m && (len($m['supplier']) > 100 || len($m['note']) > 255)))
        reply(400, ['message' => 'Ma’lumot noto‘g‘ri yoki juda uzun.']);

    $pdo->beginTransaction();
    $st = $pdo->prepare('SELECT id, quantity FROM products WHERE uid = ? FOR UPDATE');
    $st->execute([$p['id']]);
    $old = $st->fetch();

    if ($m) {
        $oldQty = $old ? (int)$old['quantity'] : 0;
        $expected = $oldQty + ($m['type'] === 'in' ? 1 : -1) * (int)$m['quantity'];
        if ($m['quantity'] < 1 || !in_array($m['type'], ['in', 'out'], true) || $expected !== (int)$p['quantity']) {
            $pdo->rollBack();
            reply(409, ['message' => 'Qoldiq o‘zgargan. Sahifani yangilang.']);
        }
    }
    $lots = json_encode($p['lots']);
    if (!$old) {
        $pdo->prepare('INSERT INTO categories (name) VALUES (?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)')
            ->execute([$p['category']]);
        $catId = (int)$pdo->lastInsertId();
        $cost = $p['lots'][0]['unitCost'] ?? 0;
        $pdo->prepare('INSERT INTO products (uid, sku, name, category_id, quantity, min_stock, purchase_price, sale_price, note, lots)
            VALUES (?,?,?,?,?,?,?,?,?,?)')->execute([$p['id'], $p['code'], $p['name'], $catId,
            $p['quantity'], $p['minimum'], $cost, $p['price'], $p['note'], $lots]);
        $dbId = (int)$pdo->lastInsertId();
    } else {
        $dbId = (int)$old['id'];
        $pdo->prepare('UPDATE products SET quantity = ?, lots = ? WHERE id = ?')->execute([$p['quantity'], $lots, $dbId]);
        if ($m && $m['type'] === 'in')
            $pdo->prepare('UPDATE products SET purchase_price = ? WHERE id = ?')->execute([$m['unitPrice'], $dbId]);
    }
    if ($m) {
        $pdo->prepare('INSERT INTO stock_movements (uid, product_id, user_id, movement_type, reason, quantity, note,
            move_date, unit_price, cost_total, balance, supplier) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
            ->execute([$m['id'], $dbId, $_SESSION['user_id'], $m['type'], $m['reason'], $m['quantity'],
            $m['note'], $m['date'], $m['unitPrice'], $m['costTotal'], $m['balance'], $m['supplier']]);
    }
    $pdo->commit();
    reply(200, ['ok' => true]);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    error_log($e->getMessage());
    if ($e instanceof PDOException && $e->getCode() === '23000')
        reply(409, ['message' => 'Bu kod bilan mahsulot allaqachon mavjud.']);
    reply(500, ['message' => 'Bazada xatolik yuz berdi.']);
}