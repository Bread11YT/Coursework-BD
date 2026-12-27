<?php
/**
 * Форма оформления бронирования игрового места.
 */

require_once __DIR__ . '/function.php';

initSession();

$items = myMainBasket();
if (count($items) === 0) {
    renderMessagePage(
        'Корзина пуста',
        'Чтобы оформить бронь, сначала добавьте хотя бы один тариф из каталога.',
        'info',
        [['href' => 'tariffs.php', 'label' => 'Перейти к тарифам', 'primary' => true]]
    );
    exit;
}

$profile = getCurrentClientProfile();
$csrf = getCsrfToken();
$minDateTime = date('Y-m-d\TH:i');
$defaultDateTime = date('Y-m-d\TH:i', time() + 3600);

renderHeader('Оформление брони', 'basket', count($items));
?>
<section class="body_form">
    <div class="form-card">
        <h1 class="signup_head">Данные клиента</h1>
        <form action="saveorder.php" method="POST" class="app-form" novalidate>
            <input type="hidden" name="csrf_token" value="<?= e($csrf) ?>">

            <div class="field">
                <label for="order-fio">ФИО <span class="req-mark" aria-hidden="true">*</span></label>
                <input
                    type="text"
                    id="order-fio"
                    name="fio"
                    required
                    maxlength="100"
                    autocomplete="name"
                    enterkeyhint="next"
                    value="<?= e($profile['ФИО'] ?? '') ?>"
                    data-error="order-fio-error"
                >
                <div id="order-fio-error" class="error-msg">
                    <span role="img" aria-label="Ошибка">!</span> Укажите фамилию, имя и отчество (до 100 символов).
                </div>
            </div>

            <div class="field">
                <label for="order-phone">Телефон <span class="req-mark" aria-hidden="true">*</span></label>
                <span id="order-phone-hint" class="hint">Например: +7 (999) 123-45-67</span>
                <input
                    type="tel"
                    id="order-phone"
                    name="phone"
                    required
                    maxlength="20"
                    autocomplete="tel"
                    enterkeyhint="next"
                    aria-describedby="order-phone-hint"
                    value="<?= e($profile['Телефон'] ?? '') ?>"
                    data-error="order-phone-error"
                >
                <div id="order-phone-error" class="error-msg">
                    <span role="img" aria-label="Ошибка">!</span> Укажите контактный телефон (до 20 символов).
                </div>
            </div>

            <div class="field">
                <label for="order-email">Email</label>
                <span id="order-email-hint" class="hint">Необязательно, формат: you@example.com</span>
                <input
                    type="email"
                    id="order-email"
                    name="email"
                    maxlength="60"
                    autocomplete="email"
                    autocorrect="off"
                    spellcheck="false"
                    enterkeyhint="next"
                    aria-describedby="order-email-hint"
                    value="<?= e($profile['Email'] ?? '') ?>"
                    data-error="order-email-error"
                >
                <div id="order-email-error" class="error-msg">
                    <span role="img" aria-label="Ошибка">!</span> Введите адрес электронной почты в формате you@example.com.
                </div>
            </div>

            <div class="field">
                <label for="order-birthday">Дата рождения</label>
                <span id="order-birthday-hint" class="hint">Необязательно; для ночных пакетов требуется 18+</span>
                <input
                    type="date"
                    id="order-birthday"
                    name="birthday"
                    autocomplete="bday"
                    aria-describedby="order-birthday-hint"
                    value="<?= e($profile['ДатаРождения'] ?? '') ?>"
                    data-error="order-birthday-error"
                >
                <div id="order-birthday-error" class="error-msg">
                    <span role="img" aria-label="Ошибка">!</span> Проверьте дату рождения.
                </div>
            </div>

            <div class="field">
                <label for="order-start">Дата и время начала игры <span class="req-mark" aria-hidden="true">*</span></label>
                <span id="order-start-hint" class="hint">Не раньше текущего времени</span>
                <input
                    type="datetime-local"
                    id="order-start"
                    name="start"
                    required
                    min="<?= e($minDateTime) ?>"
                    value="<?= e($defaultDateTime) ?>"
                    aria-describedby="order-start-hint"
                    data-error="order-start-error"
                >
                <div id="order-start-error" class="error-msg">
                    <span role="img" aria-label="Ошибка">!</span> Выберите дату и время начала игры не раньше текущего момента.
                </div>
            </div>

            <button type="submit" class="button_entry_reg button-full">Забронировать</button>
        </form>
    </div>
</section>
<?php
renderFooter();
