<?php
/**
 * Добавление выбранного тарифа в корзину.
 */

require_once __DIR__ . '/function.php';

initSession();

$idGood = filter($_GET['id'] ?? $_POST['id'] ?? 0, 'i');
if ($idGood > 0) {
    add2basket(session_id(), $idGood);
}

header('Location: basket.php');
exit;
