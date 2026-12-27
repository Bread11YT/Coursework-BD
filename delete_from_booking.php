<?php
/**
 * Отмена (удаление) брони текущего клиента.
 */

require_once __DIR__ . '/function.php';

initSession();

$id = filter($_GET['id'] ?? $_POST['id'] ?? 0, 'i');
if ($id > 0) {
    $userId = !empty($_SESSION['user_id']) ? (int)$_SESSION['user_id'] : null;
    bookingDel($id, session_id(), $userId);
}

header('Location: bookings.php');
exit;
