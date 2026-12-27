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
})();
