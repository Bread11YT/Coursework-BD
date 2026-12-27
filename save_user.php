<?php
/**
 * Обработчик регистрации нового пользователя.
 */

require_once __DIR__ . '/function.php';

initSession();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: register.php');
    exit;
}

if (!verifyCsrfToken($_POST['csrf_token'] ?? null)) {
    renderMessagePage(
        'Ошибка безопасности',
        'Недействительный токен формы. Обновите страницу и повторите попытку.',
        'error',
        [['href' => 'register.php', 'label' => 'Назад к регистрации', 'primary' => true]]
    );
    exit;
}

$login = filter($_POST['login'] ?? '');
$password = (string)($_POST['password'] ?? '');

if ($login === '' || trim($password) === '') {
    renderMessagePage(
        'Ошибка регистрации',
        'Заполните логин и пароль.',
        'error',
        [['href' => 'register.php', 'label' => 'Назад', 'primary' => true]]
    );
    exit;
}

if (mb_strlen($login, 'UTF-8') > 30) {
    renderMessagePage(
        'Ошибка регистрации',
        'Логин не должен превышать 30 символов.',
        'error',
        [['href' => 'register.php', 'label' => 'Назад', 'primary' => true]]
    );
    exit;
}

if (mb_strlen($password, 'UTF-8') > 30 || mb_strlen($password, 'UTF-8') < 4) {
    renderMessagePage(
        'Ошибка регистрации',
        'Пароль должен содержать от 4 до 30 символов.',
        'error',
        [['href' => 'register.php', 'label' => 'Назад', 'primary' => true]]
    );
    exit;
}

connectDB();
$db = $GLOBALS['mysqli'];

$checkStmt = $db->prepare('SELECT `id` FROM `users` WHERE `login` = ? LIMIT 1');
if (!$checkStmt) {
    handleMissingTableIfNeeded($db);
    closeDB();
    die('Ошибка проверки логина.');
}
$checkStmt->bind_param('s', $login);
$checkStmt->execute();
$checkRes = $checkStmt->get_result();
$existing = $checkRes ? $checkRes->fetch_assoc() : null;
$checkStmt->close();

if ($existing && !empty($existing['id'])) {
    closeDB();
    renderMessagePage(
        'Логин занят',
        'Введенный вами логин уже зарегистрирован. Выберите другой логин или войдите в систему.',
        'error',
        [
            ['href' => 'register.php', 'label' => 'Назад', 'primary' => true],
            ['href' => 'login.php', 'label' => 'Войти'],
        ]
    );
    exit;
}

$hash = password_hash($password, PASSWORD_DEFAULT);
$insStmt = $db->prepare('INSERT INTO `users` (`login`, `password`) VALUES (?, ?)');
if (!$insStmt) {
    closeDB();
    die('Ошибка создания пользователя.');
}
$insStmt->bind_param('ss', $login, $hash);
$ok = $insStmt->execute();
$insStmt->close();
closeDB();

if (!$ok) {
    renderMessagePage(
        'Ошибка регистрации',
        'Не удалось сохранить учетную запись. Попробуйте еще раз.',
        'error',
        [['href' => 'register.php', 'label' => 'Назад', 'primary' => true]]
    );
    exit;
}

renderMessagePage(
    'Регистрация завершена',
    'Вы успешно зарегистрированы! Теперь вы можете войти в свою учетную запись.',
    'success',
    [
        ['href' => 'login.php', 'label' => 'Войти на сайт', 'primary' => true],
        ['href' => 'index.php', 'label' => 'На главную страницу'],
    ]
);
