/**
 * Cloudflare Worker для веб-приложения «Компьютерный клуб «Пиксель»»
 * Работает с базой данных Cloudflare D1 (binding: DB) и статикой (binding: ASSETS).
 */

const CLUB_CONFIG_JS = `window.CLUB_CONFIG = {
    clubName: 'Компьютерный клуб «Пиксель»',
    phone: '+7 (8362) 55-20-20',
    phoneHref: 'tel:+78362552020',
    apiBase: '/api',
    backendMode: 'cloudflare'
};
`;

function cleanText(val) {
  return String(val ?? '').replace(/<[^>]*>/g, '').trim();
}

function toHex(bytes) {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

async function derivePbkdf2(password, saltBytes) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return new Uint8Array(bits);
}

async function hashPassword(password) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const derived = await derivePbkdf2(password, salt);
  return `${toHex(salt)}$${toHex(derived)}`;
}

async function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 2 || parts[0].length !== 32 || parts[1].length !== 64) {
    return false;
  }
  const salt = fromHex(parts[0]);
  const expected = fromHex(parts[1]);
  const actual = await derivePbkdf2(password, salt);
  if (actual.byteLength !== expected.byteLength) return false;
  return crypto.subtle.timingSafeEqual(actual, expected);
}

async function hmacSha256(message, secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return new Uint8Array(sig);
}

async function signAuthToken(userId, login, secret) {
  const payloadBytes = new TextEncoder().encode(JSON.stringify({ uid: userId, login }));
  const payloadB64 = btoa(String.fromCharCode(...payloadBytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const sigBytes = await hmacSha256(payloadB64, secret);
  return `${payloadB64}.${toHex(sigBytes)}`;
}

async function resolveAuthUser(token, env) {
  if (!token || !token.includes('.') || !env.AUTH_SECRET) return null;
  const [payloadB64, sigHex] = token.split('.');
  if (!payloadB64 || !sigHex || sigHex.length !== 64) return null;

  const expectedSig = await hmacSha256(payloadB64, env.AUTH_SECRET);
  const providedSig = fromHex(sigHex);
  if (expectedSig.byteLength !== providedSig.byteLength) return null;
  if (!crypto.subtle.timingSafeEqual(expectedSig, providedSig)) return null;

  try {
    const padded = payloadB64.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    const row = await env.DB.prepare(
      'SELECT id, login, КодКлиента FROM users WHERE id = ? AND login = ? LIMIT 1'
    )
      .bind(Number(parsed.uid), String(parsed.login))
      .first();
    if (!row) return null;
    return {
      id: Number(row.id),
      login: String(row.login),
      clientId: row['КодКлиента'] ? Number(row['КодКлиента']) : null
    };
  } catch (_) {
    return null;
  }
}

async function getZones(db) {
  const { results } = await db
    .prepare('SELECT КодЗоны, НазваниеЗоны, КоличествоМест FROM зоны ORDER BY НазваниеЗоны')
    .all();
  return results || [];
}

async function getTariffs(db, zoneId) {
  const z = Number(zoneId || 0);
  if (z > 0) {
    const { results } = await db
      .prepare(
        `SELECT тарифы.*, зоны.НазваниеЗоны
         FROM тарифы
         INNER JOIN зоны ON тарифы.КодЗоны = зоны.КодЗоны
         WHERE тарифы.КодЗоны = ?
         ORDER BY зоны.НазваниеЗоны, тарифы.НазваниеТарифа`
      )
      .bind(z)
      .all();
    return results || [];
  }
  const { results } = await db
    .prepare(
      `SELECT тарифы.*, зоны.НазваниеЗоны
       FROM тарифы
       INNER JOIN зоны ON тарифы.КодЗоны = зоны.КодЗоны
       ORDER BY зоны.НазваниеЗоны, тарифы.НазваниеТарифа`
    )
    .all();
  return results || [];
}

async function getBasket(db, customer) {
  if (!customer) return [];
  const { results } = await db
    .prepare(
      `SELECT basket.id, тарифы.КодТарифа, тарифы.НазваниеТарифа,
              тарифы.ДлительностьЧасов, тарифы.СтоимостьТарифа, зоны.НазваниеЗоны
       FROM basket
       INNER JOIN тарифы ON тарифы.КодТарифа = basket.goodsid
       INNER JOIN зоны ON тарифы.КодЗоны = зоны.КодЗоны
       WHERE basket.customer = ?
       ORDER BY basket.id ASC`
    )
    .bind(customer)
    .all();
  return results || [];
}

async function getBookings(db, customer, user) {
  if (user) {
    const { results } = await db
      .prepare(
        `SELECT DISTINCT брони.*
         FROM брони
         INNER JOIN клиенты ON клиенты.КодКлиента = брони.КодКлиента
         LEFT JOIN users ON users.КодКлиента = клиенты.КодКлиента
         WHERE клиенты.customer = ? OR users.id = ?
         ORDER BY брони.ДатаБрони DESC, брони.КодБрони DESC`
      )
      .bind(customer, user.id)
      .all();
    return results || [];
  }
  if (!customer) return [];
  const { results } = await db
    .prepare(
      `SELECT брони.*
       FROM брони
       INNER JOIN клиенты ON клиенты.КодКлиента = брони.КодКлиента
       WHERE клиенты.customer = ?
       ORDER BY брони.ДатаБрони DESC, брони.КодБрони DESC`
    )
    .bind(customer)
    .all();
  return results || [];
}

async function getClientProfile(db, customer, user) {
  if (user) {
    const row = await db
      .prepare(
        `SELECT клиенты.*
         FROM клиенты
         LEFT JOIN users ON users.КодКлиента = клиенты.КодКлиента
         WHERE users.id = ? OR клиенты.customer = ?
         ORDER BY (users.id IS NOT NULL) DESC
         LIMIT 1`
      )
      .bind(user.id, customer)
      .first();
    return row || null;
  }
  if (!customer) return null;
  const row = await db
    .prepare('SELECT * FROM клиенты WHERE customer = ? LIMIT 1')
    .bind(customer)
    .first();
  return row || null;
}

function formatMoscowDateTime(dateObj) {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).formatToParts(dateObj);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day} ${map.hour}:${map.minute}:${map.second}`;
}

async function handleApi(request, env) {
  const url = new URL(request.url);
  let data = {};

  if (request.method === 'GET') {
    for (const [k, v] of url.searchParams.entries()) {
      data[k] = v;
    }
  } else if (request.method === 'POST') {
    data = await request.json();
  } else {
    return Response.json({ ok: false, error: 'Method not allowed' }, { status: 405 });
  }

  const action = String(data.action || '');
  const customer = cleanText(data.customer);
  const authToken = String(data.authToken || '');
  const user = await resolveAuthUser(authToken, env);

  switch (action) {
    case 'bootstrap': {
      const [zones, tariffs, basket] = await Promise.all([
        getZones(env.DB),
        getTariffs(env.DB, Number(data.zone || 0)),
        getBasket(env.DB, customer)
      ]);
      return Response.json({ ok: true, zones, tariffs, basket, user });
    }

    case 'zones':
      return Response.json({ ok: true, zones: await getZones(env.DB) });

    case 'tariffs':
      return Response.json({ ok: true, tariffs: await getTariffs(env.DB, Number(data.zone || 0)) });

    case 'basket':
      return Response.json({ ok: true, basket: await getBasket(env.DB, customer) });

    case 'bookings':
      return Response.json({ ok: true, bookings: await getBookings(env.DB, customer, user) });

    case 'clientProfile':
      return Response.json({ ok: true, profile: await getClientProfile(env.DB, customer, user) });

    case 'register': {
      const login = cleanText(data.login);
      const password = String(data.password || '');
      if (!login || !password.trim()) {
        return Response.json({ ok: false, error: 'Заполните логин и пароль.' });
      }
      if (login.length > 30) {
        return Response.json({ ok: false, error: 'Логин не должен превышать 30 символов.' });
      }
      if (password.length < 4 || password.length > 30) {
        return Response.json({ ok: false, error: 'Пароль должен содержать от 4 до 30 символов.' });
      }
      const existing = await env.DB.prepare('SELECT id FROM users WHERE LOWER(login) = LOWER(?) LIMIT 1')
        .bind(login)
        .first();
      if (existing) {
        return Response.json({ ok: false, error: 'Введенный вами логин уже зарегистрирован.' });
      }
      const hash = await hashPassword(password);
      await env.DB.prepare('INSERT INTO users (login, password) VALUES (?, ?)')
        .bind(login, hash)
        .run();
      return Response.json({ ok: true, message: 'Вы успешно зарегистрированы!' });
    }

    case 'login': {
      const login = cleanText(data.login);
      const password = String(data.password || '');
      if (!login || !password) {
        return Response.json({ ok: false, error: 'Введите логин и пароль.' });
      }
      const found = await env.DB.prepare('SELECT id, login, password, КодКлиента FROM users WHERE login = ? LIMIT 1')
        .bind(login)
        .first();
      if (!found || !(await verifyPassword(password, found.password))) {
        return Response.json({ ok: false, error: 'Неверный логин или пароль.' });
      }
      const token = await signAuthToken(Number(found.id), String(found.login), env.AUTH_SECRET);
      return Response.json({
        ok: true,
        authToken: token,
        user: {
          id: Number(found.id),
          login: String(found.login),
          clientId: found['КодКлиента'] ? Number(found['КодКлиента']) : null
        }
      });
    }

    case 'addToBasket': {
      const tariffId = Number(data.tariffId || 0);
      if (!customer || tariffId <= 0) {
        return Response.json({ ok: false, error: 'Некорректные параметры корзины.' });
      }
      const exists = await env.DB.prepare('SELECT КодТарифа FROM тарифы WHERE КодТарифа = ? LIMIT 1')
        .bind(tariffId)
        .first();
      if (!exists) {
        return Response.json({ ok: false, error: 'Тариф не найден.' });
      }
      await env.DB.prepare('INSERT INTO basket (customer, goodsid) VALUES (?, ?)')
        .bind(customer, tariffId)
        .run();
      const cntRow = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM basket WHERE customer = ?')
        .bind(customer)
        .first();
      return Response.json({ ok: true, basketCount: Number(cntRow?.cnt || 0) });
    }

    case 'removeFromBasket': {
      const basketId = Number(data.basketId || 0);
      if (!customer || basketId <= 0) {
        return Response.json({ ok: false, error: 'Некорректный идентификатор позиции.' });
      }
      await env.DB.prepare('DELETE FROM basket WHERE id = ? AND customer = ?')
        .bind(basketId, customer)
        .run();
      const cntRow = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM basket WHERE customer = ?')
        .bind(customer)
        .first();
      return Response.json({ ok: true, basketCount: Number(cntRow?.cnt || 0) });
    }

    case 'createOrder': {
      const fio = cleanText(data.fio);
      const phone = cleanText(data.phone);
      const email = cleanText(data.email);
      const birthday = cleanText(data.birthday);
      const startRaw = cleanText(data.start);

      if (!customer) {
        return Response.json({ ok: false, error: 'Не определен идентификатор сессии клиента.' });
      }
      if (!fio || !phone || !startRaw) {
        return Response.json({ ok: false, error: 'Заполните ФИО, телефон и время начала игры.' });
      }
      if (fio.length > 100 || phone.length > 20 || email.length > 60) {
        return Response.json({ ok: false, error: 'Превышена длина одного из полей.' });
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return Response.json({ ok: false, error: 'Укажите корректный адрес электронной почты.' });
      }
      // Интерпретируем datetime-local (YYYY-MM-DDTHH:mm) в часовом поясе клуба (UTC+3 Europe/Moscow)
      const normalizedStart = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(startRaw)
        ? `${startRaw}:00+03:00`
        : startRaw;
      const startDate = new Date(normalizedStart);
      if (Number.isNaN(startDate.getTime()) || startDate.getTime() < Date.now() - 60000) {
        return Response.json({ ok: false, error: 'Время начала игры должно быть не раньше текущего момента.' });
      }

      const items = await getBasket(env.DB, customer);
      if (items.length === 0) {
        return Response.json({ ok: false, error: 'Корзина пуста.' });
      }

      let clientId = user?.clientId || null;
      if (clientId) {
        await env.DB.prepare(
          'UPDATE клиенты SET ФИО = ?, Телефон = ?, Email = ?, ДатаРождения = ? WHERE КодКлиента = ?'
        )
          .bind(fio, phone, email || null, birthday || null, clientId)
          .run();
      } else {
        const upserted = await env.DB.prepare(
          `INSERT INTO клиенты (customer, ФИО, Телефон, Email, ДатаРождения)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(customer) DO UPDATE SET
             ФИО = excluded.ФИО,
             Телефон = excluded.Телефон,
             Email = excluded.Email,
             ДатаРождения = excluded.ДатаРождения
           RETURNING КодКлиента`
        )
          .bind(customer, fio, phone, email || null, birthday || null)
          .first();
        clientId = Number(upserted['КодКлиента']);

        if (user) {
          await env.DB.prepare('UPDATE users SET КодКлиента = ? WHERE id = ? AND КодКлиента IS NULL')
            .bind(clientId, user.id)
            .run();
        }
      }

      const { results: staffJoin } = await env.DB.prepare(
        `SELECT тарифы.КодТарифа, сотрудники.ФИОСотрудника
         FROM тарифы
         LEFT JOIN сотрудники ON сотрудники.КодЗоны = тарифы.КодЗоны`
      ).all();
      const staffByTariff = new Map();
      for (const s of staffJoin || []) {
        if (!staffByTariff.has(Number(s['КодТарифа'])) && s['ФИОСотрудника']) {
          staffByTariff.set(Number(s['КодТарифа']), String(s['ФИОСотрудника']));
        }
      }

      const formattedStart = formatMoscowDateTime(startDate);
      const statements = [];
      let total = 0;

      for (const item of items) {
        const staffName = staffByTariff.get(Number(item['КодТарифа'])) || 'Администратор клуба';
        const price = Number(item['СтоимостьТарифа']);
        total += price;
        statements.push(
          env.DB.prepare(
            `INSERT INTO брони (КодКлиента, Клиент, НазваниеТарифа, Сотрудник, ИтоговаяСтоимость, ДатаБрони, Статус)
             VALUES (?, ?, ?, ?, ?, ?, 'оформлена')`
          ).bind(clientId, fio, String(item['НазваниеТарифа']), staffName, price, formattedStart)
        );
      }

      statements.push(env.DB.prepare('DELETE FROM basket WHERE customer = ?').bind(customer));
      await env.DB.batch(statements);

      return Response.json({ ok: true, total, clientId });
    }

    case 'cancelBooking': {
      const bookingId = Number(data.bookingId || 0);
      if (bookingId <= 0) {
        return Response.json({ ok: false, error: 'Некорректный код брони.' });
      }
      if (user) {
        await env.DB.prepare(
          `DELETE FROM брони
           WHERE КодБрони = ?
             AND КодКлиента IN (
               SELECT клиенты.КодКлиента
               FROM клиенты
               LEFT JOIN users ON users.КодКлиента = клиенты.КодКлиента
               WHERE клиенты.customer = ? OR users.id = ?
             )`
        )
          .bind(bookingId, customer, user.id)
          .run();
      } else if (customer) {
        await env.DB.prepare(
          `DELETE FROM брони
           WHERE КодБрони = ?
             AND КодКлиента IN (SELECT КодКлиента FROM клиенты WHERE customer = ?)`
        )
          .bind(bookingId, customer)
          .run();
      }
      return Response.json({ ok: true });
    }

    default:
      return Response.json({ ok: false, error: 'Неизвестное действие.' }, { status: 400 });
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
      if (url.pathname === '/config.js') {
        return new Response(CLUB_CONFIG_JS, {
          headers: {
            'Content-Type': 'application/javascript; charset=utf-8',
            'Cache-Control': 'no-cache'
          }
        });
      }

      if (url.pathname === '/api' || url.pathname === '/api/') {
        console.log(JSON.stringify({
          message: 'api request',
          method: request.method,
          action: url.searchParams.get('action') || 'post'
        }));
        return await handleApi(request, env);
      }

      return await env.ASSETS.fetch(request);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(JSON.stringify({
        message: 'worker request failed',
        path: url.pathname,
        error: message
      }));
      if (url.pathname.startsWith('/api')) {
        return Response.json({ ok: false, error: 'Внутренняя ошибка сервера.' }, { status: 500 });
      }
      return new Response('Внутренняя ошибка сервера.', { status: 500 });
    }
  }
};
