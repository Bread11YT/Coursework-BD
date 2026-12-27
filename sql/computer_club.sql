-- Дамп базы данных «computer_club»
-- Компьютерный клуб «Пиксель»

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS `computer_club`
    DEFAULT CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;
USE `computer_club`;

DROP TABLE IF EXISTS `брони`;
DROP TABLE IF EXISTS `basket`;
DROP TABLE IF EXISTS `users`;
DROP TABLE IF EXISTS `клиенты`;
DROP TABLE IF EXISTS `сотрудники`;
DROP TABLE IF EXISTS `должностьсотрудников`;
DROP TABLE IF EXISTS `тарифы`;
DROP TABLE IF EXISTS `зоны`;

CREATE TABLE `зоны` (
    `КодЗоны` int NOT NULL AUTO_INCREMENT,
    `НазваниеЗоны` varchar(60) NOT NULL,
    `КоличествоМест` int NOT NULL DEFAULT 0,
    PRIMARY KEY (`КодЗоны`),
    UNIQUE KEY `НазваниеЗоны` (`НазваниеЗоны`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `тарифы` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `должностьсотрудников` (
    `КодДолжности` int NOT NULL AUTO_INCREMENT,
    `НазваниеДолжности` varchar(60) NOT NULL,
    PRIMARY KEY (`КодДолжности`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `сотрудники` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `клиенты` (
    `КодКлиента` int NOT NULL AUTO_INCREMENT,
    `customer` varchar(64) NOT NULL,
    `ФИО` varchar(100) NOT NULL,
    `Телефон` varchar(20) NOT NULL,
    `Email` varchar(60) DEFAULT NULL,
    `ДатаРождения` date DEFAULT NULL,
    PRIMARY KEY (`КодКлиента`),
    UNIQUE KEY `customer` (`customer`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `users` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `basket` (
    `id` int NOT NULL AUTO_INCREMENT,
    `customer` varchar(64) NOT NULL,
    `goodsid` int NOT NULL,
    PRIMARY KEY (`id`),
    KEY `basket_тариф` (`goodsid`),
    CONSTRAINT `basket_тариф` FOREIGN KEY (`goodsid`)
        REFERENCES `тарифы` (`КодТарифа`)
        ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `брони` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `зоны` (`НазваниеЗоны`, `КоличествоМест`) VALUES
('Стандарт', 20),
('Профи', 12),
('Люкс', 6),
('Консоли', 4);

INSERT INTO `должностьсотрудников` (`НазваниеДолжности`) VALUES
('Администратор игрового зала'),
('Старший администратор'),
('Администратор зоны «Люкс»'),
('Оператор консольной зоны');

INSERT INTO `тарифы` (`НазваниеТарифа`, `КодЗоны`, `ДлительностьЧасов`, `СтоимостьТарифа`, `Описание`) VALUES
('Стандарт: 1 час', 1, 1, 120.00, 'Почасовая аренда места в зоне «Стандарт»'),
('Стандарт: ночной пакет', 1, 8, 600.00, 'Игра с 23:00 до 07:00, только 18+'),
('Профи: 1 час', 2, 1, 180.00, 'Мощный компьютер, монитор 240 Гц'),
('Профи: пакет 5 часов', 2, 5, 750.00, 'Пакет из пяти часов со скидкой'),
('Люкс: 1 час', 3, 1, 300.00, 'Отдельная кабина, кресло премиум-класса'),
('Люкс: ночной пакет', 3, 8, 1900.00, 'Ночная сессия в кабине, только 18+'),
('Консоли: 1 час PlayStation 5', 4, 1, 250.00, 'Игровая приставка PlayStation 5, два геймпада'),
('Консоли: турнирный сет 3 часа', 4, 3, 650.00, 'Три часа игры для компании до четырех человек');

INSERT INTO `сотрудники` (`ФИОСотрудника`, `КодДолжности`, `КодЗоны`, `Стаж`, `Телефон`) VALUES
('Смирнов Олег Петрович', 1, 1, 4, '+7 (8362) 55-20-31'),
('Кузнецова Анна Ильинична', 2, 2, 6, '+7 (8362) 55-20-32'),
('Ветров Максим Сергеевич', 3, 3, 7, '+7 (8362) 55-20-33'),
('Егоров Илья Львович', 4, 4, 3, '+7 (8362) 55-20-34');

SET FOREIGN_KEY_CHECKS = 1;
