<?php
/**
 * Скрипт создания структуры базы данных «computer_club» и наполнения справочников.
 * Запускается при первичной установке (через браузер или CLI: php create_db.php).
 */

require_once __DIR__ . '/config.php';

$isCli = (PHP_SAPI === 'cli');
$setupToken = getenv('SETUP_TOKEN') ?: '';
$providedToken = $_GET['token'] ?? $_POST['token'] ?? '';
$force = (($_GET['force'] ?? $_POST['force'] ?? '') === '1');

mysqli_report(MYSQLI_REPORT_OFF);

$mysqli = @new mysqli(DB_HOST, DB_LOGIN, DB_PASSWORD, '', DB_PORT);
$connectedDirectly = false;

if ($mysqli->connect_errno) {
    // На части хостингов подключение возможно только с явным указанием уже созданной БД
    $mysqli = @new mysqli(DB_HOST, DB_LOGIN, DB_PASSWORD, DB_NAME, DB_PORT);
    $connectedDirectly = true;
}

if ($mysqli->connect_errno) {
    $msg = 'Ошибка подключения к MySQL: ' . $mysqli->connect_error;
    if ($isCli) {
        fwrite(STDERR, $msg . PHP_EOL);
        exit(1);
    }
    http_response_code(500);
    header('Content-Type: text/html; charset=utf-8');
    echo '<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>Ошибка установки БД</title>';
    echo '<link rel="stylesheet" href="style.css"></head><body><main class="container"><div class="message-card message-error">';
    echo '<h1>Ошибка подключения к базе данных</h1><p>' . htmlspecialchars($msg, ENT_QUOTES, 'UTF-8') . '</p>';
    echo '<p>Проверьте параметры в файле <code>config.php</code> или переменные окружения.</p>';
    echo '</div></main></body></html>';
    exit;
}

$mysqli->set_charset('utf8mb4');

if (!$connectedDirectly) {
    $dbEscaped = $mysqli->real_escape_string(DB_NAME);
    @$mysqli->query("CREATE DATABASE IF NOT EXISTS `{$dbEscaped}` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    if (!$mysqli->select_db(DB_NAME)) {
        $msg = 'Не удалось выбрать базу данных «' . DB_NAME . '»: ' . $mysqli->error;
        if ($isCli) {
            fwrite(STDERR, $msg . PHP_EOL);
            exit(1);
        }
        http_response_code(500);
        header('Content-Type: text/html; charset=utf-8');
        echo '<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>Ошибка установки БД</title>';
        echo '<link rel="stylesheet" href="style.css"></head><body><main class="container"><div class="message-card message-error">';
        echo '<h1>Ошибка выбора базы данных</h1><p>' . htmlspecialchars($msg, ENT_QUOTES, 'UTF-8') . '</p>';
        echo '</div></main></body></html>';
        exit;
    }
}

$alreadyInitialized = false;
$checkRes = @$mysqli->query("SHOW TABLES LIKE 'зоны'");
if ($checkRes instanceof mysqli_result) {
    $alreadyInitialized = ($checkRes->num_rows > 0);
    $checkRes->free();
}

// Защита от случайного пересоздания рабочей БД через публичный URL
if (!$isCli && $alreadyInitialized) {
    $tokenOk = ($setupToken !== '' && hash_equals($setupToken, (string)$providedToken));
    if (!$force || ($setupToken !== '' && !$tokenOk)) {
        header('Content-Type: text/html; charset=utf-8');
        echo '<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">';
        echo '<title>База данных уже инициализирована</title><link rel="stylesheet" href="style.css"></head><body>';
        echo '<main class="container"><div class="message-card">';
        echo '<h1>База данных уже настроена</h1>';
        echo '<p>Таблицы базы данных <strong>' . htmlspecialchars(DB_NAME, ENT_QUOTES, 'UTF-8') . '</strong> уже существуют.</p>';
        if ($setupToken === '') {
            echo '<p>Чтобы пересоздать таблицы и сбросить данные, передайте параметр <code>?force=1</code> или выполните <code>php create_db.php</code> на сервере.</p>';
        } else {
            echo '<p>Для пересоздания укажите <code>?force=1&amp;token=...</code> с актуальным <code>SETUP_TOKEN</code>.</p>';
        }
        echo '<p class="message-actions"><a class="btn-primary" href="index.php">Перейти на главную</a></p>';
        echo '</div></main></body></html>';
        $mysqli->close();
        exit;
    }
}

$tables = [];

$tables[] = "CREATE TABLE `зоны` (
    `КодЗоны` int NOT NULL AUTO_INCREMENT,
    `НазваниеЗоны` varchar(60) NOT NULL,
    `КоличествоМест` int NOT NULL DEFAULT 0,
    PRIMARY KEY (`КодЗоны`),
    UNIQUE KEY `НазваниеЗоны` (`НазваниеЗоны`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";

$tables[] = "CREATE TABLE `тарифы` (
    `КодТарифа` int NOT NULL AUTO_INCREMENT,
    `НазваниеТарифа` varchar(120) NOT NULL,
    `КодЗоны` int NOT NULL,
    `ДлительностьЧасов` int NOT NULL DEFAULT 1,
    `СтоимостьТарифа` decimal(10,2) NOT NULL,
    `Описание` text,
    PRIMARY KEY (`КодТарифа`),
    KEY `КодЗоны` (`КодЗоны`),
    CONSTRAINT `тарифы_зона` FOREIGN KEY (`КодЗоны`)
        REFERENCES `зоны` (`КодЗоны`)
        ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";

$tables[] = "CREATE TABLE `должностьсотрудников` (
    `КодДолжности` int NOT NULL AUTO_INCREMENT,
    `НазваниеДолжности` varchar(60) NOT NULL,
    PRIMARY KEY (`КодДолжности`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";

$tables[] = "CREATE TABLE `сотрудники` (
    `КодСотрудника` int NOT NULL AUTO_INCREMENT,
    `ФИОСотрудника` varchar(100) NOT NULL,
    `КодДолжности` int NOT NULL,
    `КодЗоны` int NOT NULL,
    `Стаж` int NOT NULL DEFAULT 0,
    `Телефон` varchar(20) DEFAULT NULL,
    PRIMARY KEY (`КодСотрудника`),
    KEY `сотрудники_должность` (`КодДолжности`),
    KEY `сотрудники_зона` (`КодЗоны`),
    CONSTRAINT `сотрудники_должность` FOREIGN KEY (`КодДолжности`)
        REFERENCES `должностьсотрудников` (`КодДолжности`)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT `сотрудники_зона` FOREIGN KEY (`КодЗоны`)
        REFERENCES `зоны` (`КодЗоны`)
        ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";

$tables[] = "CREATE TABLE `клиенты` (
    `КодКлиента` int NOT NULL AUTO_INCREMENT,
    `customer` varchar(64) NOT NULL,
    `ФИО` varchar(100) NOT NULL,
    `Телефон` varchar(20) NOT NULL,
    `Email` varchar(60) DEFAULT NULL,
    `ДатаРождения` date DEFAULT NULL,
    PRIMARY KEY (`КодКлиента`),
    UNIQUE KEY `customer` (`customer`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";

$tables[] = "CREATE TABLE `users` (
    `id` int NOT NULL AUTO_INCREMENT,
    `login` varchar(30) NOT NULL,
    `password` varchar(255) NOT NULL,
    `КодКлиента` int DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `login` (`login`),
    UNIQUE KEY `users_клиент` (`КодКлиента`),
    CONSTRAINT `users_клиент` FOREIGN KEY (`КодКлиента`)
        REFERENCES `клиенты` (`КодКлиента`)
        ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";

$tables[] = "CREATE TABLE `basket` (
    `id` int NOT NULL AUTO_INCREMENT,
    `customer` varchar(64) NOT NULL,
    `goodsid` int NOT NULL,
    PRIMARY KEY (`id`),
    KEY `basket_тариф` (`goodsid`),
    CONSTRAINT `basket_тариф` FOREIGN KEY (`goodsid`)
        REFERENCES `тарифы` (`КодТарифа`)
        ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";

$tables[] = "CREATE TABLE `брони` (
    `КодБрони` int NOT NULL AUTO_INCREMENT,
    `КодКлиента` int DEFAULT NULL,
    `Клиент` varchar(100) NOT NULL,
    `НазваниеТарифа` varchar(120) NOT NULL,
    `Сотрудник` varchar(100) NOT NULL,
    `ИтоговаяСтоимость` decimal(10,2) NOT NULL,
    `ДатаБрони` datetime NOT NULL,
    `Статус` enum('оформлена','выполнена','отменена') NOT NULL DEFAULT 'оформлена',
    PRIMARY KEY (`КодБрони`),
    KEY `брони_клиент` (`КодКлиента`),
    CONSTRAINT `брони_клиент` FOREIGN KEY (`КодКлиента`)
        REFERENCES `клиенты` (`КодКлиента`)
        ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";

$drops = [
    'брони',
    'basket',
    'users',
    'клиенты',
    'сотрудники',
    'должностьсотрудников',
    'тарифы',
    'зоны',
];

$seeds = [
    "INSERT INTO `зоны` (`НазваниеЗоны`, `КоличествоМест`) VALUES
    ('Стандарт', 20),
    ('Профи', 12),
    ('Люкс', 6),
    ('Консоли', 4)",

    "INSERT INTO `должностьсотрудников` (`НазваниеДолжности`) VALUES
    ('Администратор игрового зала'),
    ('Старший администратор'),
    ('Администратор зоны «Люкс»'),
    ('Оператор консольной зоны')",

    "INSERT INTO `тарифы` (`НазваниеТарифа`, `КодЗоны`, `ДлительностьЧасов`, `СтоимостьТарифа`, `Описание`) VALUES
    ('Стандарт: 1 час', 1, 1, 120.00, 'Почасовая аренда места в зоне «Стандарт»'),
    ('Стандарт: ночной пакет', 1, 8, 600.00, 'Игра с 23:00 до 07:00, только 18+'),
    ('Профи: 1 час', 2, 1, 180.00, 'Мощный компьютер, монитор 240 Гц'),
    ('Профи: пакет 5 часов', 2, 5, 750.00, 'Пакет из пяти часов со скидкой'),
    ('Люкс: 1 час', 3, 1, 300.00, 'Отдельная кабина, кресло премиум-класса'),
    ('Люкс: ночной пакет', 3, 8, 1900.00, 'Ночная сессия в кабине, только 18+'),
    ('Консоли: 1 час PlayStation 5', 4, 1, 250.00, 'Игровая приставка PlayStation 5, два геймпада'),
    ('Консоли: турнирный сет 3 часа', 4, 3, 650.00, 'Три часа игры для компании до четырех человек')",

    "INSERT INTO `сотрудники` (`ФИОСотрудника`, `КодДолжности`, `КодЗоны`, `Стаж`, `Телефон`) VALUES
    ('Смирнов Олег Петрович', 1, 1, 4, '+7 (8362) 55-20-31'),
    ('Кузнецова Анна Ильинична', 2, 2, 6, '+7 (8362) 55-20-32'),
    ('Ветров Максим Сергеевич', 3, 3, 7, '+7 (8362) 55-20-33'),
    ('Егоров Илья Львович', 4, 4, 3, '+7 (8362) 55-20-34')",
];

$errors = [];
$mysqli->query('SET FOREIGN_KEY_CHECKS = 0');

foreach ($drops as $table) {
    if (!$mysqli->query("DROP TABLE IF EXISTS `{$table}`")) {
        $errors[] = "DROP {$table}: " . $mysqli->error;
    }
}

foreach ($tables as $sql) {
    if (!$mysqli->query($sql)) {
        $errors[] = 'CREATE TABLE: ' . $mysqli->error;
    }
}

foreach ($seeds as $sql) {
    if (!$mysqli->query($sql)) {
        $errors[] = 'INSERT SEED: ' . $mysqli->error;
    }
}

$mysqli->query('SET FOREIGN_KEY_CHECKS = 1');
$mysqli->close();

if ($isCli) {
    if ($errors) {
        fwrite(STDERR, "Ошибки при создании БД:\n" . implode("\n", $errors) . PHP_EOL);
        exit(1);
    }
    echo "База данных '" . DB_NAME . "' успешно создана и заполнена." . PHP_EOL;
    exit(0);
}

header('Content-Type: text/html; charset=utf-8');
?>
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Установка базы данных — <?= htmlspecialchars(CLUB_NAME, ENT_QUOTES, 'UTF-8') ?></title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
<main class="container">
    <div class="message-card <?= $errors ? 'message-error' : 'message-success' ?>">
        <?php if ($errors): ?>
            <h1>Ошибка при создании базы данных</h1>
            <ul>
                <?php foreach ($errors as $err): ?>
                    <li><?= htmlspecialchars($err, ENT_QUOTES, 'UTF-8') ?></li>
                <?php endforeach; ?>
            </ul>
        <?php else: ?>
            <h1>База данных успешно создана</h1>
            <p>Структура базы данных <strong><?= htmlspecialchars(DB_NAME, ENT_QUOTES, 'UTF-8') ?></strong> создана, справочники игровых зон, тарифов, должностей и сотрудников заполнены.</p>
            <p class="message-actions">
                <a class="btn-primary" href="index.php">Перейти на главную страницу</a>
                <a class="btn-secondary" href="tariffs.php">Открыть каталог тарифов</a>
            </p>
        <?php endif; ?>
    </div>
</main>
</body>
</html>
