(() => {
    'use strict';

    const STORAGE_KEYS = {
        CUSTOMER: 'pixel_customer_id',
        AUTH_TOKEN: 'pixel_auth_token',
        USER: 'pixel_auth_user',
        GAS_URL: 'pixel_gas_url_override',
        DEMO_DB: 'pixel_demo_db_v1'
    };

    function getCustomerId() {
        let id = localStorage.getItem(STORAGE_KEYS.CUSTOMER);
        if (!id) {
            id = (typeof crypto !== 'undefined' && crypto.randomUUID)
                ? crypto.randomUUID()
                : 'cust_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10);
            localStorage.setItem(STORAGE_KEYS.CUSTOMER, id);
        }
        return id;
    }

    function getGasUrl() {
        const cfg = (window.CLUB_CONFIG && window.CLUB_CONFIG.gasUrl) ? window.CLUB_CONFIG.gasUrl.trim() : '';
        if (cfg) return cfg;
        return (localStorage.getItem(STORAGE_KEYS.GAS_URL) || '').trim();
    }

    function setGasUrlOverride(url) {
        const clean = String(url || '').trim();
        if (clean) {
            localStorage.setItem(STORAGE_KEYS.GAS_URL, clean);
        } else {
            localStorage.removeItem(STORAGE_KEYS.GAS_URL);
        }
    }

    function getAuthToken() {
        return localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN) || '';
    }

    function getStoredUser() {
        try {
            const raw = localStorage.getItem(STORAGE_KEYS.USER);
            return raw ? JSON.parse(raw) : null;
        } catch (_) {
            return null;
        }
    }

    function saveSession(authToken, user) {
        if (authToken && user) {
            localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, authToken);
            localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
        }
    }

    function clearSession() {
        localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
        localStorage.removeItem(STORAGE_KEYS.USER);
    }

    // Локальное хранилище-фолбэк, пока пользователь не подключил Google Apps Script URL
    function getDemoDb() {
        try {
            const raw = localStorage.getItem(STORAGE_KEYS.DEMO_DB);
            if (raw) return JSON.parse(raw);
        } catch (_) {}

        const initial = {
            zones: [
                { КодЗоны: 1, НазваниеЗоны: 'Стандарт', КоличествоМест: 20 },
                { КодЗоны: 2, НазваниеЗоны: 'Профи', КоличествоМест: 12 },
                { КодЗоны: 3, НазваниеЗоны: 'Люкс', КоличествоМест: 6 },
                { КодЗоны: 4, НазваниеЗоны: 'Консоли', КоличествоМест: 4 }
            ],
            tariffs: [
                { КодТарифа: 1, НазваниеТарифа: 'Стандарт: 1 час', КодЗоны: 1, ДлительностьЧасов: 1, СтоимостьТарифа: 120, Описание: 'Почасовая аренда места в зоне «Стандарт»' },
                { КодТарифа: 2, НазваниеТарифа: 'Стандарт: ночной пакет', КодЗоны: 1, ДлительностьЧасов: 8, СтоимостьТарифа: 600, Описание: 'Игра с 23:00 до 07:00, только 18+' },
                { КодТарифа: 3, НазваниеТарифа: 'Профи: 1 час', КодЗоны: 2, ДлительностьЧасов: 1, СтоимостьТарифа: 180, Описание: 'Мощный компьютер, монитор 240 Гц' },
                { КодТарифа: 4, НазваниеТарифа: 'Профи: пакет 5 часов', КодЗоны: 2, ДлительностьЧасов: 5, СтоимостьТарифа: 750, Описание: 'Пакет из пяти часов со скидкой' },
                { КодТарифа: 5, НазваниеТарифа: 'Люкс: 1 час', КодЗоны: 3, ДлительностьЧасов: 1, СтоимостьТарифа: 300, Описание: 'Отдельная кабина, кресло премиум-класса' },
                { КодТарифа: 6, НазваниеТарифа: 'Люкс: ночной пакет', КодЗоны: 3, ДлительностьЧасов: 8, СтоимостьТарифа: 1900, Описание: 'Ночная сессия в кабине, только 18+' },
                { КодТарифа: 7, НазваниеТарифа: 'Консоли: 1 час PlayStation 5', КодЗоны: 4, ДлительностьЧасов: 1, СтоимостьТарифа: 250, Описание: 'Игровая приставка PlayStation 5, два геймпада' },
                { КодТарифа: 8, НазваниеТарифа: 'Консоли: турнирный сет 3 часа', КодЗоны: 4, ДлительностьЧасов: 3, СтоимостьТарифа: 650, Описание: 'Три часа игры для компании до четырех человек' }
            ],
            staff: [
                { КодСотрудника: 1, ФИОСотрудника: 'Смирнов Олег Петрович', КодЗоны: 1 },
                { КодСотрудника: 2, ФИОСотрудника: 'Кузнецова Анна Ильинична', КодЗоны: 2 },
                { КодСотрудника: 3, ФИОСотрудника: 'Ветров Максим Сергеевич', КодЗоны: 3 },
                { КодСотрудника: 4, ФИОСотрудника: 'Егоров Илья Львович', КодЗоны: 4 }
            ],
            clients: [],
            users: [],
            basket: [],
            bookings: []
        };
        localStorage.setItem(STORAGE_KEYS.DEMO_DB, JSON.stringify(initial));
        return initial;
    }

    function saveDemoDb(db) {
        localStorage.setItem(STORAGE_KEYS.DEMO_DB, JSON.stringify(db));
    }

    function demoCall(action, payload = {}) {
        const db = getDemoDb();
        const customer = getCustomerId();
        const zoneMap = Object.fromEntries(db.zones.map((z) => [z.КодЗоны, z.НазваниеЗоны]));
        const getTariffs = (zoneId = 0) => {
            let list = db.tariffs.map((t) => ({ ...t, НазваниеЗоны: zoneMap[t.КодЗоны] || '' }));
            if (zoneId > 0) list = list.filter((t) => t.КодЗоны === Number(zoneId));
            return list.sort((a, b) =>
                a.НазваниеЗоны.localeCompare(b.НазваниеЗоны, 'ru') ||
                a.НазваниеТарифа.localeCompare(b.НазваниеТарифа, 'ru')
            );
        };
        const getBasket = () => {
            const tMap = Object.fromEntries(getTariffs(0).map((t) => [t.КодТарифа, t]));
            return db.basket
                .filter((b) => b.customer === customer)
                .map((b) => {
                    const t = tMap[b.goodsid];
                    return t ? {
                        id: b.id,
                        КодТарифа: t.КодТарифа,
                        НазваниеТарифа: t.НазваниеТарифа,
                        ДлительностьЧасов: t.ДлительностьЧасов,
                        СтоимостьТарифа: t.СтоимостьТарифа,
                        НазваниеЗоны: t.НазваниеЗоны
                    } : null;
                })
                .filter(Boolean);
        };
        const currentUser = getStoredUser();

        switch (action) {
            case 'bootstrap':
                return {
                    ok: true,
                    demo: true,
                    zones: [...db.zones].sort((a, b) => a.НазваниеЗоны.localeCompare(b.НазваниеЗоны, 'ru')),
                    tariffs: getTariffs(Number(payload.zone || 0)),
                    basket: getBasket(),
                    user: currentUser
                };
            case 'tariffs':
                return { ok: true, demo: true, tariffs: getTariffs(Number(payload.zone || 0)) };
            case 'basket':
                return { ok: true, demo: true, basket: getBasket() };
            case 'addToBasket': {
                const tariffId = Number(payload.tariffId || 0);
                if (!db.tariffs.some((t) => t.КодТарифа === tariffId)) {
                    return { ok: false, error: 'Тариф не найден.' };
                }
                const nextId = db.basket.reduce((m, r) => Math.max(m, r.id), 0) + 1;
                db.basket.push({ id: nextId, customer, goodsid: tariffId });
                saveDemoDb(db);
                return { ok: true, demo: true, basketCount: getBasket().length };
            }
            case 'removeFromBasket': {
                const bid = Number(payload.basketId || 0);
                db.basket = db.basket.filter((b) => !(b.id === bid && b.customer === customer));
                saveDemoDb(db);
                return { ok: true, demo: true, basketCount: getBasket().length };
            }
            case 'register': {
                const login = String(payload.login || '').trim();
                const password = String(payload.password || '');
                if (!login || !password.trim()) return { ok: false, error: 'Заполните логин и пароль.' };
                if (login.length > 30) return { ok: false, error: 'Логин не должен превышать 30 символов.' };
                if (password.length < 4 || password.length > 30) return { ok: false, error: 'Пароль должен содержать от 4 до 30 символов.' };
                if (db.users.some((u) => u.login.toLowerCase() === login.toLowerCase())) {
                    return { ok: false, error: 'Введенный вами логин уже зарегистрирован.' };
                }
                const id = db.users.reduce((m, u) => Math.max(m, u.id), 0) + 1;
                db.users.push({ id, login, password, КодКлиента: null });
                saveDemoDb(db);
                return { ok: true, demo: true, message: 'Вы успешно зарегистрированы!' };
            }
            case 'login': {
                const login = String(payload.login || '').trim();
                const password = String(payload.password || '');
                const user = db.users.find((u) => u.login === login && u.password === password);
                if (!user) return { ok: false, error: 'Неверный логин или пароль.' };
                const token = 'demo_' + user.id;
                const uObj = { id: user.id, login: user.login, clientId: user.КодКлиента };
                saveSession(token, uObj);
                return { ok: true, demo: true, authToken: token, user: uObj };
            }
            case 'clientProfile': {
                let c = null;
                if (currentUser && currentUser.clientId) {
                    c = db.clients.find((x) => x.КодКлиента === currentUser.clientId) || null;
                }
                if (!c) {
                    c = db.clients.find((x) => x.customer === customer) || null;
                }
                return { ok: true, demo: true, profile: c };
            }
            case 'createOrder': {
                const fio = String(payload.fio || '').trim();
                const phone = String(payload.phone || '').trim();
                const email = String(payload.email || '').trim();
                const birthday = String(payload.birthday || '').trim();
                const startRaw = String(payload.start || '').trim();
                if (!fio || !phone || !startRaw) return { ok: false, error: 'Заполните ФИО, телефон и время начала игры.' };
                const startDate = new Date(startRaw);
                if (isNaN(startDate.getTime()) || startDate.getTime() < Date.now() - 60000) {
                    return { ok: false, error: 'Время начала игры должно быть не раньше текущего момента.' };
                }
                const items = getBasket();
                if (!items.length) return { ok: false, error: 'Корзина пуста.' };

                let client = (currentUser && currentUser.clientId)
                    ? db.clients.find((c) => c.КодКлиента === currentUser.clientId)
                    : db.clients.find((c) => c.customer === customer);
                if (client) {
                    client.ФИО = fio;
                    client.Телефон = phone;
                    client.Email = email;
                    client.ДатаРождения = birthday;
                } else {
                    const cid = db.clients.reduce((m, c) => Math.max(m, c.КодКлиента), 0) + 1;
                    client = { КодКлиента: cid, customer, ФИО: fio, Телефон: phone, Email: email, ДатаРождения: birthday };
                    db.clients.push(client);
                }
                if (currentUser && !currentUser.clientId) {
                    const u = db.users.find((x) => x.id === currentUser.id);
                    if (u) u.КодКлиента = client.КодКлиента;
                    currentUser.clientId = client.КодКлиента;
                    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(currentUser));
                }

                const pad = (n) => String(n).padStart(2, '0');
                const formattedStart = `${startDate.getFullYear()}-${pad(startDate.getMonth() + 1)}-${pad(startDate.getDate())} ${pad(startDate.getHours())}:${pad(startDate.getMinutes())}:00`;
                let nextBookingId = db.bookings.reduce((m, b) => Math.max(m, b.КодБрони), 0) + 1;
                let total = 0;

                for (const item of items) {
                    const tRow = db.tariffs.find((t) => t.КодТарифа === item.КодТарифа);
                    const sRow = tRow ? db.staff.find((s) => s.КодЗоны === tRow.КодЗоны) : null;
                    const price = Number(item.СтоимостьТарифа);
                    total += price;
                    db.bookings.push({
                        КодБрони: nextBookingId++,
                        КодКлиента: client.КодКлиента,
                        Клиент: fio,
                        НазваниеТарифа: item.НазваниеТарифа,
                        Сотрудник: sRow ? sRow.ФИОСотрудника : 'Администратор клуба',
                        ИтоговаяСтоимость: price,
                        ДатаБрони: formattedStart,
                        Статус: 'оформлена'
                    });
                }
                db.basket = db.basket.filter((b) => b.customer !== customer);
                saveDemoDb(db);
                return { ok: true, demo: true, total, clientId: client.КодКлиента };
            }
            case 'bookings': {
                const allowed = new Set();
                if (currentUser && currentUser.clientId) allowed.add(currentUser.clientId);
                db.clients.filter((c) => c.customer === customer).forEach((c) => allowed.add(c.КодКлиента));
                const rows = db.bookings
                    .filter((b) => allowed.has(b.КодКлиента))
                    .sort((a, b) => b.ДатаБрони.localeCompare(a.ДатаБрони) || b.КодБрони - a.КодБрони);
                return { ok: true, demo: true, bookings: rows };
            }
            case 'cancelBooking': {
                const bid = Number(payload.bookingId || 0);
                const allowed = new Set();
                if (currentUser && currentUser.clientId) allowed.add(currentUser.clientId);
                db.clients.filter((c) => c.customer === customer).forEach((c) => allowed.add(c.КодКлиента));
                db.bookings = db.bookings.filter((b) => !(b.КодБрони === bid && allowed.has(b.КодКлиента)));
                saveDemoDb(db);
                return { ok: true, demo: true };
            }
            default:
                return { ok: false, error: 'Неизвестное действие.' };
        }
    }

    async function callApi(action, payload = {}, method = 'GET') {
        const apiBase = (window.CLUB_CONFIG && window.CLUB_CONFIG.apiBase) ? window.CLUB_CONFIG.apiBase.trim() : '';
        const customer = getCustomerId();
        const authToken = getAuthToken();

        if (apiBase) {
            if (method === 'GET') {
                const url = new URL(apiBase, window.location.origin);
                url.searchParams.set('action', action);
                url.searchParams.set('customer', customer);
                if (authToken) url.searchParams.set('authToken', authToken);
                Object.entries(payload).forEach(([k, v]) => {
                    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
                });
                const res = await fetch(url.toString(), { method: 'GET' });
                return await res.json();
            }

            const res = await fetch(apiBase, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action, customer, authToken, ...payload })
            });
            return await res.json();
        }

        const gasUrl = getGasUrl();
        if (!gasUrl) {
            return demoCall(action, payload);
        }

        if (method === 'GET') {
            const url = new URL(gasUrl);
            url.searchParams.set('action', action);
            url.searchParams.set('customer', customer);
            if (authToken) url.searchParams.set('authToken', authToken);
            Object.entries(payload).forEach(([k, v]) => {
                if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
            });

            const res = await fetch(url.toString(), { method: 'GET', redirect: 'follow' });
            if (!res.ok) throw new Error('Ошибка сервера Google Apps Script: ' + res.status);
            return await res.json();
        }

        // Важно: text/plain предотвращает CORS preflight OPTIONS, который GAS не обрабатывает
        const res = await fetch(gasUrl, {
            method: 'POST',
            redirect: 'follow',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action, customer, authToken, ...payload })
        });
        if (!res.ok) throw new Error('Ошибка сервера Google Apps Script: ' + res.status);
        return await res.json();
    }

    function formatMoney(amount) {
        return Number(amount || 0).toLocaleString('ru-RU', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    function formatDateRu(isoLike) {
        if (!isoLike) return '';
        const normalized = String(isoLike).replace(' ', 'T');
        const dt = new Date(normalized);
        if (isNaN(dt.getTime())) return String(isoLike);
        const pad = (n) => String(n).padStart(2, '0');
        return `${pad(dt.getDate())}.${pad(dt.getMonth() + 1)}.${dt.getFullYear()} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
    }

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    window.ClubApi = {
        getCustomerId,
        getGasUrl,
        setGasUrlOverride,
        getStoredUser,
        saveSession,
        clearSession,
        callApi,
        formatMoney,
        formatDateRu,
        escapeHtml
    };
})();
