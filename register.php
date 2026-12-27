<?php
/**
 * Форма регистрации нового пользователя.
 */

require_once __DIR__ . '/function.php';

initSession();
if (!empty($_SESSION['login'])) {
    header('Location: index.php');
    exit;
}

$csrf = getCsrfToken();
renderHeader('Регистрация', '');
?>
<section class="body_form">
    <div class="form-card">
        <h1 class="signup_head">Регистрация</h1>
        <form action="save_user.php" method="POST" class="app-form" novalidate>
            <input type="hidden" name="csrf_token" value="<?= e($csrf) ?>">

            <div class="field">
                <label for="reg-login">Логин <span class="req-mark" aria-hidden="true">*</span></label>
                <span id="reg-login-hint" class="hint">До 30 символов, уникальный логин</span>
                <input
                    type="text"
                    id="reg-login"
                    name="login"
                    required
                    maxlength="30"
                    autocomplete="username"
                    autocorrect="off"
                    autocapitalize="none"
                    spellcheck="false"
                    enterkeyhint="next"
                    aria-describedby="reg-login-hint"
                    data-error="reg-login-error"
                >
                <div id="reg-login-error" class="error-msg">
                    <span role="img" aria-label="Ошибка">!</span> Введите логин (от 1 до 30 символов).
                </div>
            </div>

            <div class="field">
                <label for="reg-password">Пароль <span class="req-mark" aria-hidden="true">*</span></label>
                <span id="reg-password-hint" class="hint">От 4 до 30 символов</span>
                <div class="password-wrap">
                    <input
                        type="password"
                        id="reg-password"
                        name="password"
                        required
                        minlength="4"
                        maxlength="30"
                        autocomplete="new-password"
                        enterkeyhint="done"
                        aria-describedby="reg-password-hint"
                        data-error="reg-password-error"
                    >
                    <button
                        type="button"
                        class="password-toggle"
                        aria-pressed="false"
                        aria-label="Показать пароль"
                        data-toggle-password="reg-password"
                    >Показать</button>
                </div>
                <div id="reg-password-error" class="error-msg">
                    <span role="img" aria-label="Ошибка">!</span> Пароль должен содержать от 4 до 30 символов.
                </div>
            </div>

            <button type="submit" class="button_entry_reg">Зарегистрироваться</button>
        </form>
        <p class="form-footer-link">
            Уже есть учетная запись? <a class="check_link" href="login.php">Войти</a>
        </p>
    </div>
</section>
<?php
renderFooter();
