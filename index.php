<?php
declare(strict_types=1);

ini_set('display_errors', '1');
error_reporting(E_ALL);

require_once __DIR__ . '/config/database.php';

$rows = $pdo->query('SELECT id, sku, name, quantity, sale_price FROM products ORDER BY id ASC')->fetchAll();
?>
<!DOCTYPE html>
<html lang="uz">
<head>
  <meta charset="UTF-8">
  <title>Ombor bazasi</title>
</head>
<body>
  <h2>Bazada saqlangan mahsulotlar</h2>
  <table border="1" cellpadding="8" cellspacing="0">
    <tr>
      <th>ID</th>
      <th>SKU</th>
      <th>Nomi</th>
      <th>Soni</th>
      <th>Narxi</th>
    </tr>
    <?php foreach ($rows as $r): ?>
      <tr>
        <td><?= (int)$r['id'] ?></td>
        <td><?= htmlspecialchars((string)$r['sku'], ENT_QUOTES, 'UTF-8') ?></td>
        <td><?= htmlspecialchars((string)$r['name'], ENT_QUOTES, 'UTF-8') ?></td>
        <td><?= (int)$r['quantity'] ?></td>
        <td><?= htmlspecialchars((string)$r['sale_price'], ENT_QUOTES, 'UTF-8') ?></td>
      </tr>
    <?php endforeach; ?>
  </table>
</body>
</html>