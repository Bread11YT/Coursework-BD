<?php
/**
 * Удаление тарифа из корзины.
 */

require_once __DIR__ . '/function.php';

initSession();

$id = filter($_GET['id'] ?? $_POST['id'] ?? 0, 'i');
if ($id > 0) {
    basketDel($id, session_id());
}

header('Location: basket.php');
exit;
