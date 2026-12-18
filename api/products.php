<?php
// api/products.php
declare(strict_types=1);

session_start();
header('Content-Type: application/json; charset=utf-8');

$dbConfig = __DIR__ . '/../config/database.php';
if (is_file($dbConfig) && filesize($dbConfig) > 0) {
    require_once $dbConfig;
}

if (!isset($pdo) || !($pdo instanceof PDO)) {
    $pdo = new PDO(
        'mysql:host=127.0.0.1;dbname=ombor_uz;charset=utf8mb4',
        'root',
        '',
        [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]
    );
}

try {
    $stmt = $pdo->query('SELECT id, sku, name, quantity, sale_price FROM products ORDER BY id ASC');
    echo json_encode([
        'ok'   => true,
        'data' => $stmt->fetchAll(),
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode([
        'ok'    => false,
        'error' => $e->getMessage(),
    ], JSON_UNESCAPED_UNICODE);
}

async function loadProducts() {
  const container = document.getElementById('products-list');
  if (!container) return;

  const res = await fetch('/api/products.php');
  const json = await res.json();

  if (!json.ok) {
    container.innerHTML = `<p>Xato: ${json.error}</p>`;
    return;
  }

  container.innerHTML = json.data
    .map(item => `
      <tr>
        <td>${item.id}</td>
        <td>${item.sku}</td>
        <td>${item.name}</td>
        <td>${item.quantity}</td>
        <td>${item.sale_price}</td>
      </tr>
    `)
    .join('');
}

document.addEventListener('DOMContentLoaded', loadProducts);