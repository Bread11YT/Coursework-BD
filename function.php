<?php
/**
 * Библиотека функций работы с базой данных, сессией и шаблонами интерфейса.
 */

require_once __DIR__ . '/config.php';

$mysqli = null;

/**
 * Инициализирует PHP-сессию с безопасными параметрами cookie.
 */
function initSession(): void
{
    if (session_status() === PHP_SESSION_NONE) {
        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'httponly' => true,
            'samesite' => 'Lax',
            'secure' => $isHttps,
        ]);
        session_start();
    }
}

/**
 * Экранирование вывода HTML.
 */
function e(?string $value): string
{
    return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/**
 * Очистка и приведение входных параметров к нужному типу.
 */
function filter($str, $type = 's')
{
    switch ($type) {
        case 'i':
            return (int)$str;
        case 's':
        default:
            return trim(strip_tags((string)$str));
    }
}

/**
 * CSRF-токен текущей сессии.
 */
function getCsrfToken(): string
{
    initSession();
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

/**
 * Проверка CSRF-токена.
 */
function verifyCsrfToken(?string $token): bool
{
    initSession();
    $sessionToken = $_SESSION['csrf_token'] ?? '';
    return $sessionToken !== '' && is_string($token) && hash_equals($sessionToken, $token);
}

/**
 * Подключение к базе данных MySQL.
 */
function connectDB(): void
{
    global $mysqli;
    mysqli_report(MYSQLI_REPORT_OFF);
    $mysqli = @new mysqli(DB_HOST, DB_LOGIN, DB_PASSWORD, DB_NAME, DB_PORT);
    if ($mysqli->connect_errno) {
        http_response_code(500);
        die('Ошибка подключения к базе данных: ' . e($mysqli->connect_error));
    }
    $mysqli->set_charset('utf8mb4');
}

/**
 * Закрытие соединения с базой данных.
 */
function closeDB(): void
{
    global $mysqli;
    if ($mysqli instanceof mysqli) {
        $mysqli->close();
        $mysqli = null;
    }
}

/**
 * Преобразование результата mysqli_result в массив ассоциативных строк.
 */
function catalogArray($data): array
{
    $array = [];
    if ($data instanceof mysqli_result) {
        while ($row = $data->fetch_assoc()) {
            $array[] = $row;
        }
        $data->free();
    }
    return $array;
}

/**
 * Проверка, инициализированы ли таблицы БД.
 */
function handleMissingTableIfNeeded(mysqli $db): void
{
    if ($db->errno === 1146) {
        closeDB();
        renderMessagePage(
            'База данных не инициализирована',
            'Таблицы базы данных еще не созданы. Запустите скрипт первоначальной установки, чтобы создать структуру и наполнить справочники.',
            'error',
            [['href' => 'create_db.php', 'label' => 'Создать базу данных', 'primary' => true]],
            0
        );
        exit;
    }
}

/**
 * Выборка списка игровых зон.
 */
function selectZones(): array
{
    connectDB();
    $db = $GLOBALS['mysqli'];
    $sql = 'SELECT * FROM `зоны` ORDER BY `НазваниеЗоны`';
    $res = $db->query($sql);
    if (!$res) {
        handleMissingTableIfNeeded($db);
        die('Ошибка запроса зон: ' . e($db->error));
    }
    $rows = catalogArray($res);
    closeDB();
    return $rows;
}

/**
 * Выборка каталога тарифов с фильтром по коду игровой зоны.
 */
function selectTariffs($zone = 0): array
{
    connectDB();
    $db = $GLOBALS['mysqli'];
    $zoneId = (int)$zone;

    $sql = 'SELECT `тарифы`.*, `зоны`.`НазваниеЗоны`
            FROM `тарифы`
            INNER JOIN `зоны` ON `тарифы`.`КодЗоны` = `зоны`.`КодЗоны`';

    if ($zoneId > 0) {
        $sql .= ' WHERE `тарифы`.`КодЗоны` = ?';
    }
    $sql .= ' ORDER BY `зоны`.`НазваниеЗоны`, `тарифы`.`НазваниеТарифа`';

    if ($zoneId > 0) {
        $stmt = $db->prepare($sql);
        if (!$stmt) {
            handleMissingTableIfNeeded($db);
            die('Ошибка подготовки запроса тарифов: ' . e($db->error));
        }
        $stmt->bind_param('i', $zoneId);
        $stmt->execute();
        $res = $stmt->get_result();
        $rows = catalogArray($res);
        $stmt->close();
    } else {
        $res = $db->query($sql);
        if (!$res) {
            handleMissingTableIfNeeded($db);
            die('Ошибка запроса тарифов: ' . e($db->error));
        }
        $rows = catalogArray($res);
    }

    closeDB();
    return $rows;
}

/**
 * Выборка всех сотрудников с наименованиями должностей.
 */
function selectAllStaff(): array
{
    connectDB();
    $db = $GLOBALS['mysqli'];
    $sql = 'SELECT `сотрудники`.*, `должностьсотрудников`.`НазваниеДолжности`
            FROM `сотрудники`
            INNER JOIN `должностьсотрудников`
                ON `сотрудники`.`КодДолжности` = `должностьсотрудников`.`КодДолжности`';
    $res = $db->query($sql);
    if (!$res) {
        handleMissingTableIfNeeded($db);
        die('Ошибка запроса сотрудников: ' . e($db->error));
    }
    $rows = catalogArray($res);
    closeDB();
    return $rows;
}

/**
 * Определение сотрудника, закрепленного за зоной выбранного тарифа.
 * Вызывается при открытом соединении (внутри saveOrder).
 */
function staffForTariff($tariffId): string
{
    $db = $GLOBALS['mysqli'];
    $id = (int)$tariffId;
    $sql = 'SELECT `сотрудники`.`ФИОСотрудника`
            FROM `сотрудники`
            INNER JOIN `тарифы` ON `тарифы`.`КодЗоны` = `сотрудники`.`КодЗоны`
            WHERE `тарифы`.`КодТарифа` = ?
            LIMIT 1';
    $stmt = $db->prepare($sql);
    if (!$stmt) {
        return '';
    }
    $stmt->bind_param('i', $id);
    $stmt->execute();
    $res = $stmt->get_result();
    $row = $res ? $res->fetch_assoc() : null;
    $stmt->close();
    return $row ? (string)$row['ФИОСотрудника'] : 'Администратор клуба';
}

/**
 * Добавление тарифа в корзину текущего посетителя.
 */
function add2basket($customer, $goodsid): bool
{
    $id = (int)$goodsid;
    if ($id <= 0 || $customer === '') {
        return false;
    }

    connectDB();
    $db = $GLOBALS['mysqli'];

    $checkStmt = $db->prepare('SELECT `КодТарифа` FROM `тарифы` WHERE `КодТарифа` = ? LIMIT 1');
    if (!$checkStmt) {
        handleMissingTableIfNeeded($db);
        closeDB();
        return false;
    }
    $checkStmt->bind_param('i', $id);
    $checkStmt->execute();
    $checkRes = $checkStmt->get_result();
    $exists = ($checkRes && $checkRes->num_rows > 0);
    $checkStmt->close();

    if (!$exists) {
        closeDB();
        return false;
    }

    $stmt = $db->prepare('INSERT INTO `basket` (`customer`, `goodsid`) VALUES (?, ?)');
    if (!$stmt) {
        closeDB();
        return false;
    }
    $cust = (string)$customer;
    $stmt->bind_param('si', $cust, $id);
    $ok = $stmt->execute();
    $stmt->close();
    closeDB();
    return $ok;
}

/**
 * Получение содержимого корзины текущего посетителя.
 */
function myMainBasket(): array
{
    initSession();
    connectDB();
    $db = $GLOBALS['mysqli'];
    $customer = session_id();

    $sql = 'SELECT `basket`.`id`, `тарифы`.`КодТарифа`, `тарифы`.`НазваниеТарифа`,
                   `тарифы`.`ДлительностьЧасов`, `тарифы`.`СтоимостьТарифа`, `зоны`.`НазваниеЗоны`
            FROM `basket`
            INNER JOIN `тарифы` ON `тарифы`.`КодТарифа` = `basket`.`goodsid`
            INNER JOIN `зоны` ON `тарифы`.`КодЗоны` = `зоны`.`КодЗоны`
            WHERE `basket`.`customer` = ?
            ORDER BY `basket`.`id` ASC';

    $stmt = $db->prepare($sql);
    if (!$stmt) {
        handleMissingTableIfNeeded($db);
        die('Ошибка запроса корзины: ' . e($db->error));
    }
    $stmt->bind_param('s', $customer);
    $stmt->execute();
    $res = $stmt->get_result();
    $rows = catalogArray($res);
    $stmt->close();
    closeDB();
    return $rows;
}

/**
 * Количество позиций в корзине текущего посетителя.
 */
function basketCount(): int
{
    initSession();
    connectDB();
    $db = $GLOBALS['mysqli'];
    $customer = session_id();
    $stmt = $db->prepare('SELECT COUNT(*) AS cnt FROM `basket` WHERE `customer` = ?');
    if (!$stmt) {
        closeDB();
        return 0;
    }
    $stmt->bind_param('s', $customer);
    $stmt->execute();
    $res = $stmt->get_result();
    $row = $res ? $res->fetch_assoc() : null;
    $stmt->close();
    closeDB();
    return $row ? (int)$row['cnt'] : 0;
}

/**
 * Удаление позиции из корзины с проверкой владельца сессии.
 */
function basketDel($id, ?string $customer = null): void
{
    $rowId = (int)$id;
    if ($rowId <= 0) {
        return;
    }
    connectDB();
    $db = $GLOBALS['mysqli'];

    if ($customer !== null) {
        $stmt = $db->prepare('DELETE FROM `basket` WHERE `id` = ? AND `customer` = ?');
        $stmt->bind_param('is', $rowId, $customer);
    } else {
        $stmt = $db->prepare('DELETE FROM `basket` WHERE `id` = ?');
        $stmt->bind_param('i', $rowId);
    }

    if ($stmt) {
        $stmt->execute();
        $stmt->close();
    }
    closeDB();
}

/**
 * Сохранение или обновление данных клиента при оформлении брони.
 */
function saveClient($customer, $fio, $phone, $email, $birthday): int
{
    initSession();
    connectDB();
    $db = $GLOBALS['mysqli'];

    $cust = (string)$customer;
    $fioVal = (string)$fio;
    $phoneVal = (string)$phone;
    $emailVal = ($email !== '' && $email !== null) ? (string)$email : null;
    $bdayVal = ($birthday !== '' && $birthday !== null) ? (string)$birthday : null;

    // Если пользователь авторизован и уже привязан к клиенту, обновляем его карточку
    if (!empty($_SESSION['user_id'])) {
        $userId = (int)$_SESSION['user_id'];
        $uStmt = $db->prepare('SELECT `КодКлиента` FROM `users` WHERE `id` = ? LIMIT 1');
        if ($uStmt) {
            $uStmt->bind_param('i', $userId);
            $uStmt->execute();
            $uRes = $uStmt->get_result();
            $uRow = $uRes ? $uRes->fetch_assoc() : null;
            $uStmt->close();

            if ($uRow && !empty($uRow['КодКлиента'])) {
                $existingClientId = (int)$uRow['КодКлиента'];
                $upd = $db->prepare(
                    'UPDATE `клиенты`
                     SET `ФИО` = ?, `Телефон` = ?, `Email` = ?, `ДатаРождения` = ?
                     WHERE `КодКлиента` = ?'
                );
                if ($upd) {
                    $upd->bind_param('ssssi', $fioVal, $phoneVal, $emailVal, $bdayVal, $existingClientId);
                    $upd->execute();
                    $upd->close();
                    closeDB();
                    return $existingClientId;
                }
            }
        }
    }

    $sql = 'INSERT INTO `клиенты` (`customer`, `ФИО`, `Телефон`, `Email`, `ДатаРождения`)
            VALUES (?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                `КодКлиента` = LAST_INSERT_ID(`КодКлиента`),
                `ФИО` = VALUES(`ФИО`),
                `Телефон` = VALUES(`Телефон`),
                `Email` = VALUES(`Email`),
                `ДатаРождения` = VALUES(`ДатаРождения`)';

    $stmt = $db->prepare($sql);
    if (!$stmt) {
        die('Ошибка сохранения клиента: ' . e($db->error));
    }
    $stmt->bind_param('sssss', $cust, $fioVal, $phoneVal, $emailVal, $bdayVal);
    if (!$stmt->execute()) {
        die('Ошибка сохранения клиента: ' . e($stmt->error));
    }
    $clientId = (int)$db->insert_id;
    $stmt->close();

    // Привязываем клиента к учетной записи пользователя, если он вошел в систему
    if (!empty($_SESSION['user_id']) && $clientId > 0) {
        $userId = (int)$_SESSION['user_id'];
        $linkStmt = $db->prepare('UPDATE `users` SET `КодКлиента` = ? WHERE `id` = ? AND `КодКлиента` IS NULL');
        if ($linkStmt) {
            $linkStmt->bind_param('ii', $clientId, $userId);
            $linkStmt->execute();
            $linkStmt->close();
        }
        $_SESSION['client_id'] = $clientId;
    }

    closeDB();
    return $clientId;
}

/**
 * Оформление броней из корзины в рамках одной транзакции InnoDB.
 */
function saveOrder($clientId, $fio, $items, $start): float
{
    initSession();
    connectDB();
    $db = $GLOBALS['mysqli'];

    $db->begin_transaction();
    $total = 0.0;

    try {
        $insertStmt = $db->prepare(
            "INSERT INTO `брони`
                (`КодКлиента`, `Клиент`, `НазваниеТарифа`, `Сотрудник`, `ИтоговаяСтоимость`, `ДатаБрони`, `Статус`)
             VALUES (?, ?, ?, ?, ?, ?, 'оформлена')"
        );
        if (!$insertStmt) {
            throw new RuntimeException($db->error);
        }

        $cid = (int)$clientId;
        $fioStr = (string)$fio;
        $startStr = (string)$start;

        foreach ($items as $item) {
            $staff = staffForTariff($item['КодТарифа']);
            $tariffName = (string)$item['НазваниеТарифа'];
            $price = (float)$item['СтоимостьТарифа'];

            $insertStmt->bind_param('isssds', $cid, $fioStr, $tariffName, $staff, $price, $startStr);
            if (!$insertStmt->execute()) {
                throw new RuntimeException($insertStmt->error);
            }
            $total += $price;
        }
        $insertStmt->close();

        $cust = session_id();
        $delStmt = $db->prepare('DELETE FROM `basket` WHERE `customer` = ?');
        if (!$delStmt) {
            throw new RuntimeException($db->error);
        }
        $delStmt->bind_param('s', $cust);
        if (!$delStmt->execute()) {
            throw new RuntimeException($delStmt->error);
        }
        $delStmt->close();

        $db->commit();
    } catch (Throwable $ex) {
        $db->rollback();
        closeDB();
        die('Ошибка при оформлении брони: ' . e($ex->getMessage()));
    }

    closeDB();
    return $total;
}

/**
 * Получение броней текущего клиента (по сессии или связанной учетной записи).
 */
function myBookings($customer): array
{
    initSession();
    connectDB();
    $db = $GLOBALS['mysqli'];
    $cust = (string)$customer;

    if (!empty($_SESSION['user_id'])) {
        $userId = (int)$_SESSION['user_id'];
        $sql = 'SELECT DISTINCT `брони`.*
                FROM `брони`
                INNER JOIN `клиенты` ON `клиенты`.`КодКлиента` = `брони`.`КодКлиента`
                LEFT JOIN `users` ON `users`.`КодКлиента` = `клиенты`.`КодКлиента`
                WHERE `клиенты`.`customer` = ? OR `users`.`id` = ?
                ORDER BY `брони`.`ДатаБрони` DESC, `брони`.`КодБрони` DESC';
        $stmt = $db->prepare($sql);
        if (!$stmt) {
            handleMissingTableIfNeeded($db);
            die('Ошибка запроса броней: ' . e($db->error));
        }
        $stmt->bind_param('si', $cust, $userId);
    } else {
        $sql = 'SELECT `брони`.*
                FROM `брони`
                INNER JOIN `клиенты` ON `клиенты`.`КодКлиента` = `брони`.`КодКлиента`
                WHERE `клиенты`.`customer` = ?
                ORDER BY `брони`.`ДатаБрони` DESC, `брони`.`КодБрони` DESC';
        $stmt = $db->prepare($sql);
        if (!$stmt) {
            handleMissingTableIfNeeded($db);
            die('Ошибка запроса броней: ' . e($db->error));
        }
        $stmt->bind_param('s', $cust);
    }

    $stmt->execute();
    $res = $stmt->get_result();
    $rows = catalogArray($res);
    $stmt->close();
    closeDB();
    return $rows;
}

/**
 * Удаление (отмена) брони с проверкой принадлежности текущему посетителю.
 */
function bookingDel($id, ?string $customer = null, ?int $userId = null): void
{
    $bookingId = (int)$id;
    if ($bookingId <= 0) {
        return;
    }

    connectDB();
    $db = $GLOBALS['mysqli'];

    if ($customer !== null && $userId !== null) {
        $sql = 'DELETE `брони` FROM `брони`
                INNER JOIN `клиенты` ON `клиенты`.`КодКлиента` = `брони`.`КодКлиента`
                LEFT JOIN `users` ON `users`.`КодКлиента` = `клиенты`.`КодКлиента`
                WHERE `брони`.`КодБрони` = ?
                  AND (`клиенты`.`customer` = ? OR `users`.`id` = ?)';
        $stmt = $db->prepare($sql);
        $stmt->bind_param('isi', $bookingId, $customer, $userId);
    } elseif ($customer !== null) {
        $sql = 'DELETE `брони` FROM `брони`
                INNER JOIN `клиенты` ON `клиенты`.`КодКлиента` = `брони`.`КодКлиента`
                WHERE `брони`.`КодБрони` = ? AND `клиенты`.`customer` = ?';
        $stmt = $db->prepare($sql);
        $stmt->bind_param('is', $bookingId, $customer);
    } else {
        $stmt = $db->prepare('DELETE FROM `брони` WHERE `КодБрони` = ?');
        $stmt->bind_param('i', $bookingId);
    }

    if ($stmt) {
        $stmt->execute();
        $stmt->close();
    }
    closeDB();
}

/**
 * Выборка всех броней (для администрирования).
 */
function getAllInfo(): array
{
    connectDB();
    $db = $GLOBALS['mysqli'];
    $sql = 'SELECT * FROM `брони` ORDER BY `ДатаБрони` DESC';
    $res = $db->query($sql);
    if (!$res) {
        handleMissingTableIfNeeded($db);
        die('Ошибка запроса всех броней: ' . e($db->error));
    }
    $rows = catalogArray($res);
    closeDB();
    return $rows;
}

/**
 * Получение профиля клиента текущего посетителя для автозаполнения формы бронирования.
 */
function getCurrentClientProfile(): ?array
{
    initSession();
    connectDB();
    $db = $GLOBALS['mysqli'];
    $cust = session_id();

    if (!empty($_SESSION['user_id'])) {
        $userId = (int)$_SESSION['user_id'];
        $sql = 'SELECT `клиенты`.*
                FROM `клиенты`
                LEFT JOIN `users` ON `users`.`КодКлиента` = `клиенты`.`КодКлиента`
                WHERE `users`.`id` = ? OR `клиенты`.`customer` = ?
                ORDER BY (`users`.`id` IS NOT NULL) DESC
                LIMIT 1';
        $stmt = $db->prepare($sql);
        if (!$stmt) {
            closeDB();
            return null;
        }
        $stmt->bind_param('is', $userId, $cust);
    } else {
        $sql = 'SELECT * FROM `клиенты` WHERE `customer` = ? LIMIT 1';
        $stmt = $db->prepare($sql);
        if (!$stmt) {
            closeDB();
            return null;
        }
        $stmt->bind_param('s', $cust);
    }

    $stmt->execute();
    $res = $stmt->get_result();
    $row = $res ? $res->fetch_assoc() : null;
    $stmt->close();
    closeDB();
    return $row ?: null;
}

/**
 * Форматирование денежной суммы (пробел-разделитель разрядов и два знака после запятой).
 */
function formatMoney($amount): string
{
    return number_format((float)$amount, 2, ',', ' ');
}

/**
 * Вывод верхней шапки и навигации приложения.
 */
function renderHeader(string $pageTitle, string $activePage = '', ?int $basketItemsCount = null): void
{
    initSession();
    if ($basketItemsCount === null) {
        $basketItemsCount = basketCount();
    }

    $navItems = [
        'index' => ['href' => 'index.php', 'label' => 'Главная'],
        'tariffs' => ['href' => 'tariffs.php', 'label' => 'Тарифы'],
        'basket' => ['href' => 'basket.php', 'label' => 'Корзина (' . $basketItemsCount . ')'],
        'bookings' => ['href' => 'bookings.php', 'label' => 'Мои брони'],
    ];

    header('Content-Type: text/html; charset=utf-8');
    ?>
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?= e($pageTitle) ?> — <?= e(CLUB_NAME) ?></title>
    <link rel="stylesheet" href="style.css">
    <script src="app.js" defer></script>
</head>
<body>
<header class="site-header">
    <div class="topfon" aria-hidden="true"></div>
    <nav class="site-nav" aria-label="Основная навигация">
        <div class="nav-inner">
            <button
                class="menu-button"
                type="button"
                popovertarget="site-menu"
                popovertargetaction="toggle"
                aria-controls="site-menu"
                aria-expanded="false"
            >
                <svg class="menu-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path d="M4 6h16M4 12h16M4 18h16" stroke-linecap="round"/>
                </svg>
                <span>Меню</span>
            </button>
            <ul id="site-menu" class="menu site-menu" popover="auto">
                <?php foreach ($navItems as $key => $item): ?>
                    <li>
                        <a
                            class="menu_link<?= $activePage === $key ? ' is-active' : '' ?>"
                            href="<?= e($item['href']) ?>"
                            <?= $activePage === $key ? 'aria-current="page"' : '' ?>
                        ><?= e($item['label']) ?></a>
                    </li>
                <?php endforeach; ?>
            </ul>
        </div>
    </nav>
</header>
<main class="container">
    <?php
}

/**
 * Вывод нижней части страницы.
 */
function renderFooter(): void
{
    ?>
</main>
<footer class="site-footer">
    <p><a class="footer-phone" href="<?= e(CLUB_PHONE_HREF) ?>">Бронирование по телефону: <?= e(CLUB_PHONE) ?></a></p>
</footer>
</body>
</html>
    <?php
}

/**
 * Вывод страницы системного сообщения с единым оформлением.
 */
function renderMessagePage(string $title, string $message, string $type = 'info', array $actions = [], ?int $basketItemsCount = null): void
{
    renderHeader($title, '', $basketItemsCount);
    $class = $type === 'error' ? 'message-error' : ($type === 'success' ? 'message-success' : '');
    ?>
    <section class="body_form">
        <div class="message-card <?= e($class) ?>" role="<?= $type === 'error' ? 'alert' : 'status' ?>">
            <h1><?= e($title) ?></h1>
            <p><?= e($message) ?></p>
            <?php if ($actions): ?>
                <div class="message-actions">
                    <?php foreach ($actions as $act): ?>
                        <a class="<?= !empty($act['primary']) ? 'btn-primary' : 'check_link' ?>" href="<?= e($act['href']) ?>">
                            <?= e($act['label']) ?>
                        </a>
                    <?php endforeach; ?>
                </div>
            <?php endif; ?>
        </div>
    </section>
    <?php
    renderFooter();
}
