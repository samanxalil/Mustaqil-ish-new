
<?php
$host = "localhost";
$username = "root";
$password = "";
$database = "ombor_uz";

$conn = new mysqli($host, $username, $password, $database);

if ($conn->connect_error) {
    die("Baza bilan ulanishda xatolik: " . $conn->connect_error);
}

$conn->set_charset("utf8mb4");
?>
