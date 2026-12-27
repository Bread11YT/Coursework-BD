-- Схема базы данных «computer_club» для Cloudflare D1 (SQLite)
-- Компьютерный клуб «Пиксель»

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS `зоны` (
    `КодЗоны` INTEGER PRIMARY KEY AUTOINCREMENT,
    `НазваниеЗоны` TEXT NOT NULL UNIQUE,
    `КоличествоМест` INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS `тарифы` (
    `КодТарифа` INTEGER PRIMARY KEY AUTOINCREMENT,
    `НазваниеТарифа` TEXT NOT NULL,
    `КодЗоны` INTEGER NOT NULL,
    `ДлительностьЧасов` INTEGER NOT NULL DEFAULT 1,
    `СтоимостьТарифа` REAL NOT NULL,
    `Описание` TEXT,
    FOREIGN KEY (`КодЗоны`) REFERENCES `зоны` (`КодЗоны`)
        ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE INDEX IF NOT EXISTS `idx_тарифы_КодЗоны` ON `тарифы` (`КодЗоны`);

CREATE TABLE IF NOT EXISTS `должностьсотрудников` (
    `КодДолжности` INTEGER PRIMARY KEY AUTOINCREMENT,
    `НазваниеДолжности` TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS `сотрудники` (
    `КодСотрудника` INTEGER PRIMARY KEY AUTOINCREMENT,
    `ФИОСотрудника` TEXT NOT NULL,
    `КодДолжности` INTEGER NOT NULL,
    `КодЗоны` INTEGER NOT NULL,
    `Стаж` INTEGER NOT NULL DEFAULT 0,
    `Телефон` TEXT DEFAULT NULL,
    FOREIGN KEY (`КодДолжности`) REFERENCES `должностьсотрудников` (`КодДолжности`)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    FOREIGN KEY (`КодЗоны`) REFERENCES `зоны` (`КодЗоны`)
        ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE INDEX IF NOT EXISTS `idx_сотрудники_КодДолжности` ON `сотрудники` (`КодДолжности`);
CREATE INDEX IF NOT EXISTS `idx_сотрудники_КодЗоны` ON `сотрудники` (`КодЗоны`);

CREATE TABLE IF NOT EXISTS `клиенты` (
    `КодКлиента` INTEGER PRIMARY KEY AUTOINCREMENT,
    `customer` TEXT NOT NULL UNIQUE,
    `ФИО` TEXT NOT NULL,
    `Телефон` TEXT NOT NULL,
    `Email` TEXT DEFAULT NULL,
    `ДатаРождения` TEXT DEFAULT NULL
);

CREATE TABLE IF NOT EXISTS `users` (
    `id` INTEGER PRIMARY KEY AUTOINCREMENT,
    `login` TEXT NOT NULL UNIQUE,
    `password` TEXT NOT NULL,
    `КодКлиента` INTEGER UNIQUE DEFAULT NULL,
    FOREIGN KEY (`КодКлиента`) REFERENCES `клиенты` (`КодКлиента`)
        ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE TABLE IF NOT EXISTS `basket` (
    `id` INTEGER PRIMARY KEY AUTOINCREMENT,
    `customer` TEXT NOT NULL,
    `goodsid` INTEGER NOT NULL,
    FOREIGN KEY (`goodsid`) REFERENCES `тарифы` (`КодТарифа`)
        ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE INDEX IF NOT EXISTS `idx_basket_customer` ON `basket` (`customer`);
CREATE INDEX IF NOT EXISTS `idx_basket_goodsid` ON `basket` (`goodsid`);

CREATE TABLE IF NOT EXISTS `брони` (
    `КодБрони` INTEGER PRIMARY KEY AUTOINCREMENT,
    `КодКлиента` INTEGER DEFAULT NULL,
    `Клиент` TEXT NOT NULL,
    `НазваниеТарифа` TEXT NOT NULL,
    `Сотрудник` TEXT NOT NULL,
    `ИтоговаяСтоимость` REAL NOT NULL,
    `ДатаБрони` TEXT NOT NULL,
    `Статус` TEXT NOT NULL DEFAULT 'оформлена' CHECK (`Статус` IN ('оформлена', 'выполнена', 'отменена')),
    FOREIGN KEY (`КодКлиента`) REFERENCES `клиенты` (`КодКлиента`)
        ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE INDEX IF NOT EXISTS `idx_брони_КодКлиента` ON `брони` (`КодКлиента`);
