<?php
/**
 * Сохранение оформленной брони.
 */

require_once __DIR__ . '/function.php';

initSession();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: orderform.php');
    exit;
}

if (!verifyCsrfToken($_POST['csrf_token'] ?? null)) {
    renderMessagePage(
        'Ошибка безопасности',
        'Недействительный токен формы. Вернитесь на форму оформления и повторите отправку.',
        'error',
        [['href' => 'orderform.php', 'label' => 'Назад к форме', 'primary' => true]]
    );
    exit;
}

$fio = filter($_POST['fio'] ?? '');
$phone = filter($_POST['phone'] ?? '');
$email = filter($_POST['email'] ?? '');
$birthday = filter($_POST['birthday'] ?? '');
$start = filter($_POST['start'] ?? '');
$customer = session_id();

if ($fio === '' || $phone === '' || $start === '') {
    renderMessagePage(
        'Не заполнены обязательные поля',
        'Заполните ФИО, телефон и время начала игры.',
        'error',
        [['href' => 'orderform.php', 'label' => 'Назад', 'primary' => true]]
    );
    exit;
}

if (mb_strlen($fio, 'UTF-8') > 100 || mb_strlen($phone, 'UTF-8') > 20 || mb_strlen($email, 'UTF-8') > 60) {
    renderMessagePage(
        'Превышена длина поля',
        'Проверьте корректность длины ФИО (до 100 символов), телефона (до 20) и email (до 60).',
        'error',
        [['href' => 'orderform.php', 'label' => 'Назад', 'primary' => true]]
    );
    exit;
}

if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    renderMessagePage(
        'Некорректный email',
        'Укажите корректный адрес электронной почты в формате you@example.com.',
        'error',
        [['href' => 'orderform.php', 'label' => 'Назад', 'primary' => true]]
    );
    exit;
}

if ($birthday !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $birthday)) {
    renderMessagePage(
        'Некорректная дата рождения',
        'Укажите дату рождения в формате ГГГГ-ММ-ДД.',
        'error',
        [['href' => 'orderform.php', 'label' => 'Назад', 'primary' => true]]
    );
    exit;
}

$startTime = strtotime($start);
if ($startTime === false || $startTime < time()) {
    renderMessagePage(
        'Недопустимое время начала игры',
        'Время начала игры должно быть не раньше текущего момента.',
        'error',
        [['href' => 'orderform.php', 'label' => 'Назад', 'primary' => true]]
    );
    exit;
}

$items = myMainBasket();
if (count($items) === 0) {
    renderMessagePage(
        'Корзина пуста',
        'Перед оформлением брони выберите хотя бы один тариф в каталоге.',
        'error',
        [['href' => 'tariffs.php', 'label' => 'Перейти в каталог', 'primary' => true]]
    );
    exit;
}

$clientId = saveClient($customer, $fio, $phone, $email, $birthday);
$total = saveOrder($clientId, $fio, $items, date('Y-m-d H:i:s', $startTime));

renderMessagePage(
    'Бронь оформлена',
    'Спасибо, ' . $fio . '! Бронь оформлена на сумму ' . formatMoney($total) . ' руб. Администратор зоны уже закреплен за вашим заказом.',
    'success',
    [
        ['href' => 'bookings.php', 'label' => 'Мои брони', 'primary' => true],
        ['href' => 'tariffs.php', 'label' => 'Вернуться к тарифам'],
    ]
);
