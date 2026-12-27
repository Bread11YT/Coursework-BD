(() => {
    'use strict';

    // 1. Адаптивная навигация
    const header = document.querySelector('.site-header');
    const navInner = document.querySelector('.nav-inner');
    const menuButton = document.querySelector('.menu-button');
    const siteMenu = document.getElementById('site-menu');

    if (header && navInner && menuButton && siteMenu) {
        let lastWidth = header.clientWidth;

        const syncMenuLayout = () => {
            const wasOpen = siteMenu.matches(':popover-open');
            header.classList.add('is-measuring', 'is-wide');
            const fitsInline = navInner.scrollWidth <= navInner.clientWidth + 1;

            if (fitsInline) {
                siteMenu.removeAttribute('popover');
                menuButton.setAttribute('aria-expanded', 'false');
            } else {
                header.classList.remove('is-wide');
                siteMenu.setAttribute('popover', 'auto');
                if (wasOpen && typeof siteMenu.showPopover === 'function') {
                    try { siteMenu.showPopover(); } catch (_) {}
                }
            }

            requestAnimationFrame(() => {
                header.classList.remove('is-measuring');
            });
        };

        siteMenu.addEventListener('toggle', (e) => {
            menuButton.setAttribute('aria-expanded', e.newState === 'open' ? 'true' : 'false');
        });

        const ro = new ResizeObserver(() => {
            const currentWidth = header.clientWidth;
            const isWide = header.classList.contains('is-wide');
            if (isWide || currentWidth > lastWidth) {
                syncMenuLayout();
            }
            lastWidth = currentWidth;
        });

        ro.observe(header);
        ro.observe(siteMenu);
        syncMenuLayout();
    }

    // 2. Переключатель видимости пароля
    document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-toggle-password');
            const input = targetId ? document.getElementById(targetId) : null;
            if (!input) return;
            const show = input.type === 'password';
            input.type = show ? 'text' : 'password';
            btn.setAttribute('aria-pressed', show ? 'true' : 'false');
            btn.setAttribute('aria-label', show ? 'Скрыть пароль' : 'Показать пароль');
            btn.textContent = show ? 'Скрыть' : 'Показать';
        });
    });

    // 3. Клиентская валидация после взаимодействия
    const supportsUserInvalid = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('selector(:user-invalid)');
    const announcer = document.createElement('div');
    announcer.setAttribute('aria-live', 'polite');
    announcer.classList.add('visually-hidden');
    document.body.append(announcer);

    let announceTimer;
    let announcedField;
    const dirtyState = new WeakMap();
    const flagged = new WeakSet();
    const announced = new WeakSet();

    const linkError = (el, shown) => {
        const errorId = el.dataset.error;
        if (!errorId) return;
        const ids = (el.getAttribute('aria-describedby') || '')
            .split(/\s+/)
            .filter((id) => id && id !== errorId);
        if (shown) ids.push(errorId);
        if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
        else el.removeAttribute('aria-describedby');
    };

    const announceError = (el) => {
        const errorEl = el.dataset.error ? document.getElementById(el.dataset.error) : null;
        if (!errorEl) return;
        clearTimeout(announceTimer);
        announcer.textContent = '';
        announcedField = el;
        const label = el.labels && el.labels[0] ? `${el.labels[0].textContent.trim()}: ` : '';
        const text = errorEl.textContent.replace(/\s+/g, ' ').trim();
        announceTimer = setTimeout(() => {
            announcer.textContent = label + text;
        }, 450);
    };

    const syncAria = (el, shouldAnnounce = false) => {
        if (!el.matches || !el.matches('input, select, textarea')) return;

        let isInvalid = false;
        if (supportsUserInvalid) {
            isInvalid = el.matches(':user-invalid');
        } else {
            const state = dirtyState.get(el);
            isInvalid = Boolean(state && state.hasBlurred && !el.validity.valid);
            el.classList.toggle('user-invalid-fallback', isInvalid);
        }

        if (isInvalid) {
            if (shouldAnnounce && !announced.has(el)) {
                announceError(el);
                announced.add(el);
            }
            el.setAttribute('aria-invalid', 'true');
            linkError(el, true);
            flagged.add(el);
        } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
            el.setAttribute('aria-invalid', 'false');
            linkError(el, false);
            flagged.delete(el);
            announced.delete(el);
            if (announcedField === el) {
                clearTimeout(announceTimer);
                announcer.textContent = '';
            }
        }
    };

    document.querySelectorAll('.app-form input, .app-form select, .app-form textarea').forEach((el) => syncAria(el));

    document.addEventListener('input', (e) => {
        const el = e.target;
        if (!el.matches || !el.matches('.app-form input, .app-form select, .app-form textarea')) return;
        const state = dirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
        state.hasInteracted = true;
        dirtyState.set(el, state);
        if (el.hasAttribute('aria-invalid')) syncAria(el);
    });

    document.addEventListener('blur', (e) => {
        const el = e.target;
        if (!el.matches || !el.matches('.app-form input, .app-form select, .app-form textarea')) return;
        const state = dirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
        if (state.hasInteracted) {
            state.hasBlurred = true;
            dirtyState.set(el, state);
        }
        syncAria(el, true);
    }, true);

    window.ClubFormValidation = {
        validateForm(form) {
            const startInput = form.querySelector('#order-start');
            if (startInput && startInput.value) {
                const chosen = new Date(startInput.value);
                if (!Number.isNaN(chosen.getTime()) && chosen.getTime() < Date.now() - 60000) {
                    startInput.setCustomValidity('Время начала игры должно быть не раньше текущего момента.');
                } else {
                    startInput.setCustomValidity('');
                }
            }

            if (!form.checkValidity()) {
                const controls = [...form.querySelectorAll('input, select, textarea')];
                let firstInvalid = null;
                for (const ctrl of controls) {
                    dirtyState.set(ctrl, { hasInteracted: true, hasBlurred: true });
                    if (!ctrl.validity.valid && !firstInvalid) firstInvalid = ctrl;
                    if (!supportsUserInvalid) ctrl.classList.toggle('user-invalid-fallback', !ctrl.validity.valid);
                    announced.add(ctrl);
                    syncAria(ctrl);
                }
                if (firstInvalid) firstInvalid.focus();
                return false;
            }
            return true;
        },
        syncField(ctrl) {
            if (!ctrl) return;
            if (!supportsUserInvalid) ctrl.classList.remove('user-invalid-fallback');
            syncAria(ctrl);
        }
    };

    const startField = document.getElementById('order-start');
    if (startField) {
        startField.addEventListener('input', () => startField.setCustomValidity(''));
    }

    // Обновление счетчика корзины в шапке
    window.updateHeaderBasketCount = (count) => {
        const link = document.querySelector('#nav-basket-link');
        if (link) link.textContent = `Корзина (${count})`;
    };

    // 4. Вспомогательные функции быстрого заполнения и демо-тестов для показа
    const DEMO_PROFILES = [
        { fio: 'Иванов Иван Иванович', phone: '+7 (999) 123-45-67', email: 'ivanov.test@example.com', birthday: '2002-05-14' },
        { fio: 'Смирнова Анна Сергеевна', phone: '+7 (916) 555-32-10', email: 'smirnova.demo@example.com', birthday: '2003-09-21' },
        { fio: 'Кузнецов Дмитрий Алексеевич', phone: '+7 (903) 741-85-20', email: 'kuznetsov.club@example.com', birthday: '2001-11-03' },
        { fio: 'Петрова Екатерина Олеговна', phone: '+7 (925) 480-19-74', email: 'petrova.pixel@example.com', birthday: '2004-02-28' }
    ];
    const DEMO_CREDS_KEY = 'pixel_demo_creds';
    const DEMO_PROFILE_IDX_KEY = 'pixel_demo_profile_idx';

    const toLocalDateTimeValue = (date) => {
        const pad = (n) => String(n).padStart(2, '0');
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
    };

    window.ClubDemo = {
        nextProfile() {
            let idx = Number(sessionStorage.getItem(DEMO_PROFILE_IDX_KEY) || 0);
            const profile = DEMO_PROFILES[idx % DEMO_PROFILES.length];
            sessionStorage.setItem(DEMO_PROFILE_IDX_KEY, String((idx + 1) % DEMO_PROFILES.length));
            return profile;
        },
        fillOrderForm(form) {
            if (!form) return null;
            const profile = this.nextProfile();
            const startValue = toLocalDateTimeValue(new Date(Date.now() + 3600000));
            const values = {
                'order-fio': profile.fio,
                'order-phone': profile.phone,
                'order-email': profile.email,
                'order-birthday': profile.birthday,
                'order-start': startValue
            };
            Object.entries(values).forEach(([id, val]) => {
                const el = document.getElementById(id);
                if (!el) return;
                el.setCustomValidity('');
                el.value = val;
                window.ClubFormValidation.syncField(el);
            });
            return { ...profile, start: startValue };
        },
        saveDemoCreds(login, password) {
            try {
                localStorage.setItem(DEMO_CREDS_KEY, JSON.stringify({ login, password }));
            } catch (_) {}
        },
        getDemoCreds() {
            try {
                const raw = localStorage.getItem(DEMO_CREDS_KEY);
                return raw ? JSON.parse(raw) : null;
            } catch (_) {
                return null;
            }
        },
        generateCreds() {
            const suffix = String(Math.floor(1000 + Math.random() * 9000));
            const creds = { login: `demo_${suffix}`, password: `pass${suffix}` };
            this.saveDemoCreds(creds.login, creds.password);
            return creds;
        },
        async ensureDemoLogin() {
            const { callApi, saveSession, getStoredUser } = window.ClubApi;
            const existing = getStoredUser();
            if (existing) return existing;

            let creds = this.getDemoCreds();
            if (creds) {
                const tryLogin = await callApi('login', creds, 'POST');
                if (tryLogin.ok && tryLogin.authToken) {
                    saveSession(tryLogin.authToken, tryLogin.user);
                    return tryLogin.user;
                }
            }

            creds = this.generateCreds();
            const regRes = await callApi('register', creds, 'POST');
            if (!regRes.ok) throw new Error(regRes.error || 'Не удалось создать тестовый аккаунт');
            const loginRes = await callApi('login', creds, 'POST');
            if (!loginRes.ok) throw new Error(loginRes.error || 'Не удалось выполнить вход');
            saveSession(loginRes.authToken, loginRes.user);
            return loginRes.user;
        },
        async quickAddTariffs(count = 2) {
            const { callApi } = window.ClubApi;
            const res = await callApi('tariffs', { zone: 0 }, 'GET');
            const tariffs = res.tariffs || [];
            if (!tariffs.length) throw new Error('В базе нет доступных тарифов');

            // Подбираем тарифы по разным зонам, чтобы демонстрация выглядела нагляднее
            const picked = [];
            const usedZones = new Set();
            for (const t of tariffs) {
                if (picked.length >= count) break;
                if (!usedZones.has(t.КодЗоны)) {
                    picked.push(t);
                    usedZones.add(t.КодЗоны);
                }
            }
            for (const t of tariffs) {
                if (picked.length >= count) break;
                if (!picked.includes(t)) picked.push(t);
            }

            let basketCount = 0;
            for (const t of picked) {
                const addRes = await callApi('addToBasket', { tariffId: Number(t.КодТарифа) }, 'POST');
                if (!addRes.ok) throw new Error(addRes.error || 'Ошибка добавления в корзину');
                basketCount = Number(addRes.basketCount || picked.length);
            }
            window.updateHeaderBasketCount(basketCount);
            return picked;
        },
        async quickCreateBooking() {
            const { callApi } = window.ClubApi;
            const basketRes = await callApi('basket', {}, 'GET');
            if (!basketRes.basket || basketRes.basket.length === 0) {
                await this.quickAddTariffs(1);
            }
            const profile = this.nextProfile();
            const start = toLocalDateTimeValue(new Date(Date.now() + 3600000));
            const orderRes = await callApi('createOrder', {
                fio: profile.fio,
                phone: profile.phone,
                email: profile.email,
                birthday: profile.birthday,
                start
            }, 'POST');
            if (!orderRes.ok) throw new Error(orderRes.error || 'Не удалось оформить демо-бронь');
            window.updateHeaderBasketCount(0);
            return orderRes;
        }
    };
})();
