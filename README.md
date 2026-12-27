# Компьютерный клуб «Пиксель» — веб-приложение и база данных

Веб-приложение по курсовой работе «Проектирование базы данных для компьютерного клуба» (PHP 8 + MySQL 8.0 + HTML5 + CSS3).

**Рабочий сайт:** [https://pixel-club.dan8lggflowersyt.workers.dev/](https://pixel-club.dan8lggflowersyt.workers.dev/)

## Возможности

- **Главная страница** (`index.php`) — информация о клубе, игровые зоны, статус авторизации, контактный телефон.
- **Каталог тарифов** (`tariffs.php`) — список тарифов с фильтрацией по игровым зонам («Стандарт», «Профи», «Люкс», «Консоли») и добавлением в корзину.
- **Корзина** (`basket.php`, `add2basket.php`, `delete_from_basket.php`) — хранение выбранных тарифов в БД по сессии, подсчет итоговой стоимости.
- **Оформление брони** (`orderform.php`, `saveorder.php`) — ввод данных клиента и времени начала игры, автоматический подбор сотрудника по зоне, сохранение в транзакции InnoDB.
- **Мои брони** (`bookings.php`, `delete_from_booking.php`) — просмотр оформленных броней и отмена.
- **Регистрация и вход** (`register.php`, `save_user.php`, `login.php`, `testreg.php`, `exit.php`) — хеширование паролей через `password_hash()` / `password_verify()`.

## Структура проекта

- `config.php` — параметры подключения к БД (читает `.env` и переменные окружения `DB_*`, `MYSQL*`, `MYSQL_URL` / `DATABASE_URL`).
- `create_db.php` — скрипт создания таблиц и наполнения справочников.
- `sql/computer_club.sql` — полный SQL-дамп базы данных `computer_club`.
- `function.php` — библиотека функций работы с БД, сессией и шаблонами.
- `style.css`, `app.js` — адаптивное оформление и клиентская валидация.
- `Dockerfile`, `docker-compose.yml` — контейнеризация для хостинга и локального запуска.

---

## Варианты развертывания и хостинга

### Cloudflare Workers + Static Assets + D1 (опубликовано)

Сайт и REST API развернуты на **Cloudflare Workers** с базой данных **Cloudflare D1**:

- **Рабочий URL сайта:** [https://pixel-club.dan8lggflowersyt.workers.dev/](https://pixel-club.dan8lggflowersyt.workers.dev/)
- **Файлы конфигурации:** `cloudflare/wrangler.jsonc`, `cloudflare/worker.js`, `cloudflare/schema.sql`
- **Статика:** отдается из папки `docs/` через binding `ASSETS`; `/config.js` и `/api` обслуживаются Worker-ом с подключением к базе D1 `computer-club` (`e4ca9b80-7dea-40b0-bfa1-3a0164ec28d5`).

Для повторного локального или ручного деплоя через Wrangler:
```bash
npx wrangler d1 execute computer-club --remote --file=cloudflare/schema.sql --config cloudflare/wrangler.jsonc
npx wrangler secret put AUTH_SECRET --config cloudflare/wrangler.jsonc
npx wrangler deploy --config cloudflare/wrangler.jsonc
```

### 0. GitHub Pages + Google Таблицы (без своего сервера)

В папке `docs/` размещена статическая версия сайта для **GitHub Pages**, а в файле `gas/Code.gs` — серверный скрипт **Google Apps Script**, работающий с вашей Google Таблицей (8 листов по схеме курсовой: `зоны`, `тарифы`, `должностьсотрудников`, `сотрудники`, `клиенты`, `users`, `basket`, `брони`):

- Таблица: `https://docs.google.com/spreadsheets/d/1tqvm9xsU15Bl79q-B-b5gRclQYqgOGJDTGOCBwpOe_M/edit`

**Настройка за 3 шага:**
1. Откройте Google Таблицу → **Расширения → Apps Script**, вставьте содержимое `gas/Code.gs` и сохраните.
2. Нажмите **Начать развертывание → Новое развертывание → Веб-приложение**:
   - **Запуск от имени:** Меня
   - **У кого есть доступ:** Все
   Скопируйте полученный URL вида `https://script.google.com/macros/s/.../exec` и вставьте его в `docs/config.js` (`gasUrl: '...'`).
3. Загрузите репозиторий на GitHub и в настройках репозитория (**Settings → Pages**) выберите:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main`, папка `/docs`

### 1. Docker Compose (локально или на VPS)

```bash
docker compose up -d --build
```

- Сайт: `http://localhost:8080`
- phpMyAdmin: `http://localhost:8081` (сервер `db`, логин `club_user`, пароль `club_password`)

База данных `computer_club` создается и заполняется автоматически из `sql/computer_club.sql` при первом запуске контейнера.

### 2. Облачный хостинг (Railway, Render, Fly.io, Timeweb Cloud, Coolify)

1. Загрузите проект в репозиторий GitHub.
2. Создайте сервис из `Dockerfile` и подключите базу данных MySQL 8.
3. Передайте переменные окружения:
   - `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_LOGIN`, `DB_PASSWORD` (или `MYSQL_URL` / `DATABASE_URL`, или стандартные переменные `MYSQLHOST` / `MYSQLDATABASE` от Railway — `config.php` распознает их автоматически).
   - `APP_TIMEZONE=Europe/Moscow`
   - `SETUP_TOKEN=<случайная_строка>` (для защиты повторного запуска `create_db.php`).
4. После первого запуска откройте `https://ваш-домен/create_db.php` (или импортируйте `sql/computer_club.sql`), чтобы создать таблицы и справочники.

### 3. Обычный PHP + MySQL хостинг (Beget, Timeweb, Sprinthost, Reg.ru и др.)

1. Скопируйте файлы сайта в корневую папку домена (`public_html` или `htdocs`).
2. Создайте базу данных MySQL (кодировка `utf8mb4_unicode_ci`) в панели хостинга.
3. Создайте файл `.env` на основе `.env.example` и укажите в нем данные вашей БД (`DB_HOST`, `DB_NAME`, `DB_LOGIN`, `DB_PASSWORD`).
4. Импортируйте `sql/computer_club.sql` через phpMyAdmin (если хостинг не разрешает `CREATE DATABASE`, выберите созданную БД и удалите строки `CREATE DATABASE` / `USE` в начале файла) **или** откройте `https://ваш-домен/create_db.php` в браузере.

### 4. Локальный сервер (XAMPP / OpenServer)

1. Скопируйте проект в `C:\xampp\htdocs\computer_club`.
2. Запустите Apache и MySQL в панели XAMPP.
3. Откройте `http://localhost/computer_club/create_db.php` для создания БД, затем `http://localhost/computer_club/index.php`.
