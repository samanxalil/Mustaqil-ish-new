<?php
declare(strict_types=1);

ini_set('display_errors', '1');
ini_set('display_startup_errors', '1');
error_reporting(E_ALL);

$dbConfigPath = __DIR__ . '/config/database.php';
if (is_file($dbConfigPath) && filesize($dbConfigPath) > 0) {
    require_once $dbConfigPath;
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

$products = [];
$errorMessage = null;

try {
    $stmt = $pdo->query('
        SELECT id, sku, name, quantity, sale_price
        FROM products
        ORDER BY id ASC
    ');
    $products = $stmt->fetchAll();
} catch (Throwable $e) {
    $errorMessage = $e->getMessage();
}
?>
<!DOCTYPE html>
<html lang="uz">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Ombor bazasi — Mahsulotlar</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      margin: 30px;
      background: #f7f8fa;
      color: #1f2937;
    }
    h1 {
      margin-bottom: 16px;
      font-size: 24px;
    }
    table {
      width: 100%;
      max-width: 820px;
      border-collapse: collapse;
      background: #ffffff;
    }
    th, td {
      border: 1px solid #d1d5db;
      padding: 10px 12px;
      text-align: left;
    }
    th {
      background: #e5e7eb;
    }
    .error {
      padding: 12px;
      border: 1px solid #fca5a5;
      background: #fef2f2;
      color: #991b1b;
      max-width: 820px;
    }
  </style>
</head>
<body>
  <h1>Ombor mahsulotlari (`ombor_uz`)</h1>

  <?php if ($errorMessage !== null): ?>
    <div class="error">
      <strong>Baza xatosi:</strong> <?= htmlspecialchars($errorMessage, ENT_QUOTES, 'UTF-8') ?>
    </div>
  <?php elseif (empty($products)): ?>
    <p><code>products</code> jadvalida hozircha ma’lumot yo‘q.</p>
  <?php else: ?>
    <table>
      <thead>
        <tr>
          <th>ID</th>
          <th>SKU</th>
          <th>Nomi</th>
          <th>Soni</th>
          <th>Narxi</th>
        </tr>
      </thead>
      <tbody>
        <?php foreach ($products as $item): ?>
          <tr>
            <td><?= (int)$item['id'] ?></td>
            <td><?= htmlspecialchars((string)$item['sku'], ENT_QUOTES, 'UTF-8') ?></td>
            <td><?= htmlspecialchars((string)$item['name'], ENT_QUOTES, 'UTF-8') ?></td>
            <td><?= (int)$item['quantity'] ?></td>
            <td><?= htmlspecialchars((string)$item['sale_price'], ENT_QUOTES, 'UTF-8') ?></td>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
  <?php endif; ?>
</body>
</html>