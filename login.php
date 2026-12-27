<?php
/**
 * Форма авторизации пользователя.
 */

require_once __DIR__ . '/function.php';

initSession();
if (!empty($_SESSION['login'])) {
    header('Location: index.php');
    exit;
}

$csrf = getCsrfToken();
renderHeader('Вход', '');
?>
<section class="body_form">
    <div class="form-card">
        <h1 class="signup_head">Вход на сайт</h1>
        <form action="testreg.php" method="POST" class="app-form" novalidate>
            <input type="hidden" name="csrf_token" value="<?= e($csrf) ?>">

            <div class="field">
                <label for="login-username">Логин <span class="req-mark" aria-hidden="true">*</span></label>
                <input
                    type="text"
                    id="login-username"
                    name="login"
                    required
                    maxlength="30"
                    autocomplete="username"
                    autocorrect="off"
                    autocapitalize="none"
                    spellcheck="false"
                    enterkeyhint="next"
                    data-error="login-username-error"
                >
                <div id="login-username-error" class="error-msg">
                    <span role="img" aria-label="Ошибка">!</span> Введите логин.
                </div>
            </div>

            <div class="field">
                <label for="login-password">Пароль <span class="req-mark" aria-hidden="true">*</span></label>
                <div class="password-wrap">
                    <input
                        type="password"
                        id="login-password"
                        name="password"
                        required
                        maxlength="30"
                        autocomplete="current-password"
                        enterkeyhint="done"
                        data-error="login-password-error"
                    >
                    <button
                        type="button"
                        class="password-toggle"
                        aria-pressed="false"
                        aria-label="Показать пароль"
                        data-toggle-password="login-password"
                    >Показать</button>
                </div>
                <div id="login-password-error" class="error-msg">
                    <span role="img" aria-label="Ошибка">!</span> Введите пароль.
                </div>
            </div>

            <button type="submit" class="button_entry_reg">Войти</button>
        </form>
        <p class="form-footer-link">
            Нет учетной записи? <a class="check_link" href="register.php">Зарегистрироваться</a>
        </p>
    </div>
</section>
<?php
renderFooter();
