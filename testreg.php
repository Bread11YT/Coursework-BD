<?php
/**
 * Обработчик авторизации пользователя.
 */

require_once __DIR__ . '/function.php';

initSession();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: login.php');
    exit;
}

if (!verifyCsrfToken($_POST['csrf_token'] ?? null)) {
    renderMessagePage(
        'Ошибка безопасности',
        'Недействительный токен формы. Обновите страницу и повторите вход.',
        'error',
        [['href' => 'login.php', 'label' => 'Назад ко входу', 'primary' => true]]
    );
    exit;
}

$login = filter($_POST['login'] ?? '');
$password = (string)($_POST['password'] ?? '');

if ($login === '' || $password === '') {
    renderMessagePage(
        'Ошибка входа',
        'Введите логин и пароль.',
        'error',
        [['href' => 'login.php', 'label' => 'Назад', 'primary' => true]]
    );
    exit;
}

connectDB();
$db = $GLOBALS['mysqli'];

$stmt = $db->prepare('SELECT `id`, `login`, `password`, `КодКлиента` FROM `users` WHERE `login` = ? LIMIT 1');
if (!$stmt) {
    handleMissingTableIfNeeded($db);
    closeDB();
    die('Ошибка проверки учетной записи.');
}
$stmt->bind_param('s', $login);
$stmt->execute();
$res = $stmt->get_result();
$user = $res ? $res->fetch_assoc() : null;
$stmt->close();

if (!$user || !password_verify($password, (string)$user['password'])) {
    closeDB();
    renderMessagePage(
        'Неверные данные',
        'Неверный логин или пароль. Проверьте введенные данные и попробуйте снова.',
        'error',
        [
            ['href' => 'login.php', 'label' => 'Попробовать снова', 'primary' => true],
            ['href' => 'register.php', 'label' => 'Регистрация'],
        ]
    );
    exit;
}

$oldSessionId = session_id();
session_regenerate_id(true);
$newSessionId = session_id();

// Переносим текущую корзину и карточку сессии на обновленный идентификатор сессии
if ($oldSessionId !== $newSessionId) {
    $updBasket = $db->prepare('UPDATE `basket` SET `customer` = ? WHERE `customer` = ?');
    if ($updBasket) {
        $updBasket->bind_param('ss', $newSessionId, $oldSessionId);
        $updBasket->execute();
        $updBasket->close();
    }
    $updClient = $db->prepare('UPDATE IGNORE `клиенты` SET `customer` = ? WHERE `customer` = ?');
    if ($updClient) {
        $updClient->bind_param('ss', $newSessionId, $oldSessionId);
        $updClient->execute();
        $updClient->close();
    }
}

closeDB();

$_SESSION['user_id'] = (int)$user['id'];
$_SESSION['login'] = (string)$user['login'];
$_SESSION['client_id'] = !empty($user['КодКлиента']) ? (int)$user['КодКлиента'] : null;

header('Location: index.php');
exit;
