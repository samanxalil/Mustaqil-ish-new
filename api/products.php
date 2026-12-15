<?php
// api/products.php
declare(strict_types=1);

session_start();
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../config/database.php';

if (empty($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['ok' => false, 'message' => 'Avtorizatsiya talab qilinadi.']);
    exit;
}

$q = trim($_GET['q'] ?? '');

if ($q !== '') {
    $stmt = $pdo->prepare('
        SELECT p.*, c.name AS category_name
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        WHERE p.name LIKE :q OR p.sku LIKE :q OR p.brand_or_store LIKE :q
        ORDER BY p.id DESC
    ');
    $stmt->execute(['q' => '%' . $q . '%']);
} else {
    $stmt = $pdo->query('
        SELECT p.*, c.name AS category_name
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        ORDER BY p.id DESC
    ');
}

echo json_encode(['ok' => true, 'products' => $stmt->fetchAll()]);