<?php
/**
 * Параметры подключения к базе данных и настройки приложения.
 * Поддерживает локальный запуск (XAMPP/OpenServer), Docker и облачный хостинг
 * через переменные окружения (.env, DB_*, MYSQL_URL / DATABASE_URL).
 */

$envFile = __DIR__ . '/.env';
if (is_file($envFile) && is_readable($envFile)) {
    $lines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines !== false) {
        foreach ($lines as $line) {
            $trimmed = trim($line);
            if ($trimmed === '' || str_starts_with($trimmed, '#')) {
                continue;
            }
            $pos = strpos($trimmed, '=');
            if ($pos === false) {
                continue;
            }
            $key = trim(substr($trimmed, 0, $pos));
            $val = trim(substr($trimmed, $pos + 1));
            if (
                (str_starts_with($val, '"') && str_ends_with($val, '"')) ||
                (str_starts_with($val, "'") && str_ends_with($val, "'"))
            ) {
                $val = substr($val, 1, -1);
            }
            if ($key !== '' && getenv($key) === false) {
                putenv("$key=$val");
                $_ENV[$key] = $val;
            }
        }
    }
}

$envFirst = static function (array $keys, string $default = ''): string {
    foreach ($keys as $key) {
        $val = getenv($key);
        if ($val !== false && $val !== '') {
            return $val;
        }
    }
    return $default;
};

$dbHost = $envFirst(['DB_HOST', 'MYSQLHOST', 'MYSQL_HOST'], 'localhost');
$dbPort = (int)$envFirst(['DB_PORT', 'MYSQLPORT', 'MYSQL_PORT'], '3306');
$dbLogin = $envFirst(['DB_LOGIN', 'DB_USER', 'MYSQLUSER', 'MYSQL_USER'], 'root');
$dbPassword = $envFirst(['DB_PASSWORD', 'DB_PASS', 'MYSQLPASSWORD', 'MYSQL_PASSWORD'], '');
$dbName = $envFirst(['DB_NAME', 'MYSQLDATABASE', 'MYSQL_DATABASE'], 'computer_club');

$dbUrl = $envFirst(['MYSQL_URL', 'DATABASE_URL']);
if ($dbUrl !== '' && str_starts_with($dbUrl, 'mysql://')) {
    $parts = parse_url($dbUrl);
    if (is_array($parts)) {
        if (!empty($parts['host'])) {
            $dbHost = $parts['host'];
        }
        if (!empty($parts['port'])) {
            $dbPort = (int)$parts['port'];
        }
        if (isset($parts['user'])) {
            $dbLogin = rawurldecode($parts['user']);
        }
        if (isset($parts['pass'])) {
            $dbPassword = rawurldecode($parts['pass']);
        }
        if (!empty($parts['path'])) {
            $dbName = ltrim($parts['path'], '/');
        }
    }
}

define('DB_HOST', $dbHost);
define('DB_PORT', $dbPort);
define('DB_LOGIN', $dbLogin);
define('DB_PASSWORD', $dbPassword);
define('DB_NAME', $dbName);

define('CLUB_NAME', 'Компьютерный клуб «Пиксель»');
define('CLUB_PHONE', '+7 (8362) 55-20-20');
define('CLUB_PHONE_HREF', 'tel:+78362552020');

$timezone = $envFirst(['APP_TIMEZONE'], 'Europe/Moscow');
if (!@date_default_timezone_set($timezone)) {
    date_default_timezone_set('Europe/Moscow');
}
