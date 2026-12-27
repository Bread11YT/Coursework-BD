/**
 * Google Apps Script бэкенд для веб-приложения «Компьютерный клуб «Пиксель»»
 * Работает в связке с Google Таблицей (8 листов: зоны, тарифы, должностьсотрудников,
 * сотрудники, клиенты, users, basket, брони) и фронтендом на GitHub Pages.
 *
 * Развертывание:
 * 1. Откройте Google Таблицу -> Расширения -> Apps Script.
 * 2. Вставьте этот код в Code.gs и сохраните.
 * 3. Нажмите «Начать развертывание» -> «Новое развертывание» -> Тип: «Веб-приложение».
 *    - Запуск от имени: «Меня»
 *    - У кого есть доступ: «Все» (Anyone)
 * 4. Скопируйте URL веб-приложения (https://script.google.com/macros/s/.../exec)
 *    и вставьте его в docs/config.js (или через форму подключения на сайте).
 */

const SPREADSHEET_ID = '1tqvm9xsU15Bl79q-B-b5gRclQYqgOGJDTGOCBwpOe_M';

const SHEETS = {
  ZONES: 'зоны',
  TARIFFS: 'тарифы',
  POSITIONS: 'должностьсотрудников',
  STAFF: 'сотрудники',
  CLIENTS: 'клиенты',
  USERS: 'users',
  BASKET: 'basket',
  BOOKINGS: 'брони'
};

function getSpreadsheet_() {
  return SPREADSHEET_ID
    ? SpreadsheetApp.openById(SPREADSHEET_ID)
    : SpreadsheetApp.getActiveSpreadsheet();
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    return handleAction_(params.action || 'bootstrap', params);
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

function doPost(e) {
  try {
    let body = {};
    if (e && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents);
    } else if (e && e.parameter) {
      body = e.parameter;
    }
    return handleAction_(body.action || '', body);
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

function handleAction_(action, data) {
  switch (action) {
    case 'ping':
      return jsonResponse_({ ok: true, club: 'Компьютерный клуб «Пиксель»' });
    case 'bootstrap':
      return jsonResponse_(getBootstrap_(data));
    case 'zones':
      return jsonResponse_({ ok: true, zones: readObjects_(SHEETS.ZONES) });
    case 'tariffs':
      return jsonResponse_({ ok: true, tariffs: getTariffs_(Number(data.zone || 0)) });
    case 'basket':
      return jsonResponse_({ ok: true, basket: getBasket_(String(data.customer || '')) });
    case 'bookings':
      return jsonResponse_({ ok: true, bookings: getBookings_(String(data.customer || ''), String(data.authToken || '')) });
    case 'clientProfile':
      return jsonResponse_({ ok: true, profile: getClientProfile_(String(data.customer || ''), String(data.authToken || '')) });
    case 'register':
      return withLock_(() => registerUser_(data));
    case 'login':
      return withLock_(() => loginUser_(data));
    case 'addToBasket':
      return withLock_(() => addToBasket_(data));
    case 'removeFromBasket':
      return withLock_(() => removeFromBasket_(data));
    case 'createOrder':
      return withLock_(() => createOrder_(data));
    case 'cancelBooking':
      return withLock_(() => cancelBooking_(data));
    default:
      return jsonResponse_({ ok: false, error: 'Неизвестное действие: ' + action });
  }
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    return jsonResponse_(fn());
  } finally {
    lock.releaseLock();
  }
}

function readObjects_(sheetName) {
  const sheet = getSpreadsheet_().getSheetByName(sheetName);
  if (!sheet) {
    throw new Error('Лист "' + sheetName + '" не найден в Google Таблице');
  }
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) {
    return [];
  }
  const headers = values[0].map((h) => String(h).trim());
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (row.every((cell) => cell === '' || cell === null)) {
      continue;
    }
    const obj = { _rowIndex: i + 1 };
    for (let c = 0; c < headers.length; c++) {
      let val = row[c];
      if (val instanceof Date) {
        val = formatCellDate_(headers[c], val);
      }
      obj[headers[c]] = val;
    }
    rows.push(obj);
  }
  return rows;
}

function formatCellDate_(header, dateVal) {
  const tz = Session.getScriptTimeZone() || 'Europe/Moscow';
  if (header === 'ДатаРождения') {
    return Utilities.formatDate(dateVal, tz, 'yyyy-MM-dd');
  }
  return Utilities.formatDate(dateVal, tz, 'yyyy-MM-dd HH:mm:ss');
}

function nextId_(rows, idField) {
  let maxId = 0;
  for (let i = 0; i < rows.length; i++) {
    const v = Number(rows[i][idField] || 0);
    if (v > maxId) maxId = v;
  }
  return maxId + 1;
}

function getZonesMap_() {
  const zones = readObjects_(SHEETS.ZONES);
  const map = {};
  zones.forEach((z) => {
    map[Number(z['КодЗоны'])] = String(z['НазваниеЗоны']);
  });
  return { zones, map };
}

function getTariffs_(zoneFilter) {
  const { map } = getZonesMap_();
  let tariffs = readObjects_(SHEETS.TARIFFS).map((t) => ({
    КодТарифа: Number(t['КодТарифа']),
    НазваниеТарифа: String(t['НазваниеТарифа']),
    КодЗоны: Number(t['КодЗоны']),
    НазваниеЗоны: map[Number(t['КодЗоны'])] || '',
    ДлительностьЧасов: Number(t['ДлительностьЧасов']),
    СтоимостьТарифа: Number(t['СтоимостьТарифа']),
    Описание: String(t['Описание'] || '')
  }));
  if (zoneFilter > 0) {
    tariffs = tariffs.filter((t) => t.КодЗоны === zoneFilter);
  }
  tariffs.sort((a, b) =>
    a.НазваниеЗоны.localeCompare(b.НазваниеЗоны, 'ru') ||
    a.НазваниеТарифа.localeCompare(b.НазваниеТарифа, 'ru')
  );
  return tariffs;
}

function getBasket_(customer) {
  if (!customer) return [];
  const tariffs = getTariffs_(0);
  const tariffMap = {};
  tariffs.forEach((t) => { tariffMap[t.КодТарифа] = t; });

  return readObjects_(SHEETS.BASKET)
    .filter((b) => String(b['customer']) === customer)
    .map((b) => {
      const t = tariffMap[Number(b['goodsid'])];
      if (!t) return null;
      return {
        id: Number(b['id']),
        КодТарифа: t.КодТарифа,
        НазваниеТарифа: t.НазваниеТарифа,
        ДлительностьЧасов: t.ДлительностьЧасов,
        СтоимостьТарифа: t.СтоимостьТарифа,
        НазваниеЗоны: t.НазваниеЗоны
      };
    })
    .filter(Boolean);
}

function getBootstrap_(params) {
  const customer = String(params.customer || '');
  const zone = Number(params.zone || 0);
  const authToken = String(params.authToken || '');
  const zones = readObjects_(SHEETS.ZONES).map((z) => ({
    КодЗоны: Number(z['КодЗоны']),
    НазваниеЗоны: String(z['НазваниеЗоны']),
    КоличествоМест: Number(z['КоличествоМест'])
  })).sort((a, b) => a.НазваниеЗоны.localeCompare(b.НазваниеЗоны, 'ru'));

  const user = resolveAuthUser_(authToken);
  return {
    ok: true,
    zones,
    tariffs: getTariffs_(zone),
    basket: getBasket_(customer),
    user: user ? { id: user.id, login: user.login, clientId: user.clientId } : null
  };
}

function getTokenSecret_() {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty('AUTH_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + '-' + Utilities.getUuid();
    props.setProperty('AUTH_SECRET', secret);
  }
  return secret;
}

function sha256Hex_(input) {
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, input, Utilities.Charset.UTF_8);
  return raw.map((b) => ((b < 0 ? b + 256 : b).toString(16).padStart(2, '0'))).join('');
}

function hashPassword_(password) {
  const salt = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  const hash = sha256Hex_(salt + ':' + password);
  return salt + '$' + hash;
}

function verifyPassword_(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 2) return false;
  const expected = sha256Hex_(parts[0] + ':' + password);
  return expected === parts[1];
}

function signAuthToken_(userId, login) {
  const payload = Utilities.base64EncodeWebSafe(JSON.stringify({ uid: userId, login }));
  const sig = sha256Hex_(payload + '.' + getTokenSecret_());
  return payload + '.' + sig;
}

function resolveAuthUser_(token) {
  if (!token || token.indexOf('.') === -1) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const expectedSig = sha256Hex_(parts[0] + '.' + getTokenSecret_());
  if (expectedSig !== parts[1]) return null;
  try {
    const data = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString());
    const users = readObjects_(SHEETS.USERS);
    const found = users.find((u) => Number(u['id']) === Number(data.uid) && String(u['login']) === String(data.login));
    if (!found) return null;
    return {
      id: Number(found['id']),
      login: String(found['login']),
      clientId: found['КодКлиента'] ? Number(found['КодКлиента']) : null,
      _rowIndex: found._rowIndex
    };
  } catch (_) {
    return null;
  }
}

function cleanText_(val) {
  return String(val || '').replace(/<[^>]*>/g, '').trim();
}

function registerUser_(data) {
  const login = cleanText_(data.login);
  const password = String(data.password || '');

  if (!login || !password.trim()) {
    return { ok: false, error: 'Заполните логин и пароль.' };
  }
  if (login.length > 30) {
    return { ok: false, error: 'Логин не должен превышать 30 символов.' };
  }
  if (password.length < 4 || password.length > 30) {
    return { ok: false, error: 'Пароль должен содержать от 4 до 30 символов.' };
  }

  const users = readObjects_(SHEETS.USERS);
  if (users.some((u) => String(u['login']).toLowerCase() === login.toLowerCase())) {
    return { ok: false, error: 'Введенный вами логин уже зарегистрирован.' };
  }

  const newId = nextId_(users, 'id');
  const hash = hashPassword_(password);
  const sheet = getSpreadsheet_().getSheetByName(SHEETS.USERS);
  sheet.appendRow([newId, login, hash, '']);

  return { ok: true, message: 'Вы успешно зарегистрированы!' };
}

function loginUser_(data) {
  const login = cleanText_(data.login);
  const password = String(data.password || '');
  if (!login || !password) {
    return { ok: false, error: 'Введите логин и пароль.' };
  }

  const users = readObjects_(SHEETS.USERS);
  const user = users.find((u) => String(u['login']) === login);
  if (!user || !verifyPassword_(password, user['password'])) {
    return { ok: false, error: 'Неверный логин или пароль.' };
  }

  const userId = Number(user['id']);
  const clientId = user['КодКлиента'] ? Number(user['КодКлиента']) : null;
  const authToken = signAuthToken_(userId, login);

  return {
    ok: true,
    authToken,
    user: { id: userId, login, clientId }
  };
}

function addToBasket_(data) {
  const customer = cleanText_(data.customer);
  const tariffId = Number(data.tariffId || 0);
  if (!customer || tariffId <= 0) {
    return { ok: false, error: 'Некорректные параметры добавления в корзину.' };
  }

  const tariffs = readObjects_(SHEETS.TARIFFS);
  const exists = tariffs.some((t) => Number(t['КодТарифа']) === tariffId);
  if (!exists) {
    return { ok: false, error: 'Выбранный тариф не найден.' };
  }

  const basketRows = readObjects_(SHEETS.BASKET);
  const newId = nextId_(basketRows, 'id');
  const sheet = getSpreadsheet_().getSheetByName(SHEETS.BASKET);
  sheet.appendRow([newId, customer, tariffId]);

  const count = basketRows.filter((b) => String(b['customer']) === customer).length + 1;
  return { ok: true, basketCount: count };
}

function removeFromBasket_(data) {
  const customer = cleanText_(data.customer);
  const basketId = Number(data.basketId || 0);
  if (!customer || basketId <= 0) {
    return { ok: false, error: 'Некорректный идентификатор позиции.' };
  }

  const sheet = getSpreadsheet_().getSheetByName(SHEETS.BASKET);
  const rows = readObjects_(SHEETS.BASKET);
  const target = rows.find((b) => Number(b['id']) === basketId && String(b['customer']) === customer);
  if (target) {
    sheet.deleteRow(target._rowIndex);
  }

  const remaining = readObjects_(SHEETS.BASKET).filter((b) => String(b['customer']) === customer).length;
  return { ok: true, basketCount: remaining };
}

function getClientProfile_(customer, authToken) {
  const user = resolveAuthUser_(authToken);
  const clients = readObjects_(SHEETS.CLIENTS);
  let client = null;
  if (user && user.clientId) {
    client = clients.find((c) => Number(c['КодКлиента']) === user.clientId) || null;
  }
  if (!client && customer) {
    client = clients.find((c) => String(c['customer']) === customer) || null;
  }
  if (!client) return null;
  return {
    КодКлиента: Number(client['КодКлиента']),
    ФИО: String(client['ФИО'] || ''),
    Телефон: String(client['Телефон'] || ''),
    Email: String(client['Email'] || ''),
    ДатаРождения: String(client['ДатаРождения'] || '')
  };
}

function createOrder_(data) {
  const customer = cleanText_(data.customer);
  const authUser = resolveAuthUser_(String(data.authToken || ''));
  const fio = cleanText_(data.fio);
  const phone = cleanText_(data.phone);
  const email = cleanText_(data.email);
  const birthday = cleanText_(data.birthday);
  const startRaw = cleanText_(data.start);

  if (!customer) {
    return { ok: false, error: 'Не определен идентификатор сессии клиента.' };
  }
  if (!fio || !phone || !startRaw) {
    return { ok: false, error: 'Заполните ФИО, телефон и время начала игры.' };
  }
  if (fio.length > 100 || phone.length > 20 || email.length > 60) {
    return { ok: false, error: 'Превышена допустимая длина одного из полей.' };
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Укажите корректный адрес электронной почты.' };
  }

  const startDate = new Date(startRaw);
  if (isNaN(startDate.getTime()) || startDate.getTime() < Date.now() - 60000) {
    return { ok: false, error: 'Время начала игры должно быть не раньше текущего момента.' };
  }

  const basketItems = getBasket_(customer);
  if (basketItems.length === 0) {
    return { ok: false, error: 'Корзина пуста. Выберите тариф в каталоге.' };
  }

  const ss = getSpreadsheet_();
  const clientsSheet = ss.getSheetByName(SHEETS.CLIENTS);
  const clients = readObjects_(SHEETS.CLIENTS);

  let clientRow = null;
  if (authUser && authUser.clientId) {
    clientRow = clients.find((c) => Number(c['КодКлиента']) === authUser.clientId) || null;
  }
  if (!clientRow) {
    clientRow = clients.find((c) => String(c['customer']) === customer) || null;
  }

  let clientId;
  const safePhone = "'" + phone;
  if (clientRow) {
    clientId = Number(clientRow['КодКлиента']);
    clientsSheet.getRange(clientRow._rowIndex, 3, 1, 4).setValues([[fio, safePhone, email, birthday]]);
  } else {
    clientId = nextId_(clients, 'КодКлиента');
    clientsSheet.appendRow([clientId, customer, fio, safePhone, email, birthday]);
  }

  if (authUser && !authUser.clientId) {
    const usersSheet = ss.getSheetByName(SHEETS.USERS);
    usersSheet.getRange(authUser._rowIndex, 4).setValue(clientId);
  }

  const staffRows = readObjects_(SHEETS.STAFF);
  const tariffRows = readObjects_(SHEETS.TARIFFS);
  const staffByZone = {};
  staffRows.forEach((s) => {
    const z = Number(s['КодЗоны']);
    if (!staffByZone[z]) staffByZone[z] = String(s['ФИОСотрудника']);
  });
  const zoneByTariff = {};
  tariffRows.forEach((t) => {
    zoneByTariff[Number(t['КодТарифа'])] = Number(t['КодЗоны']);
  });

  const tz = Session.getScriptTimeZone() || 'Europe/Moscow';
  const formattedStart = Utilities.formatDate(startDate, tz, 'yyyy-MM-dd HH:mm:ss');

  const bookingsSheet = ss.getSheetByName(SHEETS.BOOKINGS);
  const existingBookings = readObjects_(SHEETS.BOOKINGS);
  let nextBookingId = nextId_(existingBookings, 'КодБрони');
  let total = 0;

  const newRows = basketItems.map((item) => {
    const zoneId = zoneByTariff[item.КодТарифа];
    const staffName = staffByZone[zoneId] || 'Администратор клуба';
    const price = Number(item.СтоимостьТарифа);
    total += price;
    return [
      nextBookingId++,
      clientId,
      fio,
      item.НазваниеТарифа,
      staffName,
      price,
      "'" + formattedStart,
      'оформлена'
    ];
  });

  if (newRows.length > 0) {
    const startRow = bookingsSheet.getLastRow() + 1;
    bookingsSheet.getRange(startRow, 1, newRows.length, 8).setValues(newRows);
  }

  // Очищаем корзину клиента (удаляем строки снизу вверх, чтобы индексы не сдвигались)
  const basketSheet = ss.getSheetByName(SHEETS.BASKET);
  const basketAll = readObjects_(SHEETS.BASKET)
    .filter((b) => String(b['customer']) === customer)
    .sort((a, b) => b._rowIndex - a._rowIndex);
  basketAll.forEach((b) => basketSheet.deleteRow(b._rowIndex));

  return { ok: true, total, clientId };
}

function getBookings_(customer, authToken) {
  const authUser = resolveAuthUser_(authToken);
  const clients = readObjects_(SHEETS.CLIENTS);
  const allowedClientIds = new Set();

  if (authUser && authUser.clientId) {
    allowedClientIds.add(authUser.clientId);
  }
  if (customer) {
    clients
      .filter((c) => String(c['customer']) === customer)
      .forEach((c) => allowedClientIds.add(Number(c['КодКлиента'])));
  }

  if (allowedClientIds.size === 0) return [];

  return readObjects_(SHEETS.BOOKINGS)
    .filter((b) => allowedClientIds.has(Number(b['КодКлиента'])))
    .map((b) => ({
      КодБрони: Number(b['КодБрони']),
      КодКлиента: Number(b['КодКлиента']),
      Клиент: String(b['Клиент']),
      НазваниеТарифа: String(b['НазваниеТарифа']),
      Сотрудник: String(b['Сотрудник']),
      ИтоговаяСтоимость: Number(b['ИтоговаяСтоимость']),
      ДатаБрони: String(b['ДатаБрони']),
      Статус: String(b['Статус'] || 'оформлена')
    }))
    .sort((a, b) => b.ДатаБрони.localeCompare(a.ДатаБрони) || b.КодБрони - a.КодБрони);
}

function cancelBooking_(data) {
  const customer = cleanText_(data.customer);
  const authUser = resolveAuthUser_(String(data.authToken || ''));
  const bookingId = Number(data.bookingId || 0);
  if (bookingId <= 0) {
    return { ok: false, error: 'Некорректный код брони.' };
  }

  const clients = readObjects_(SHEETS.CLIENTS);
  const allowedClientIds = new Set();
  if (authUser && authUser.clientId) {
    allowedClientIds.add(authUser.clientId);
  }
  if (customer) {
    clients
      .filter((c) => String(c['customer']) === customer)
      .forEach((c) => allowedClientIds.add(Number(c['КодКлиента'])));
  }

  const sheet = getSpreadsheet_().getSheetByName(SHEETS.BOOKINGS);
  const bookings = readObjects_(SHEETS.BOOKINGS);
  const target = bookings.find(
    (b) => Number(b['КодБрони']) === bookingId && allowedClientIds.has(Number(b['КодКлиента']))
  );

  if (target) {
    sheet.deleteRow(target._rowIndex);
  }

  return { ok: true };
}
