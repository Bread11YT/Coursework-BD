<?php
/**
 * Главная страница приложения.
 */

require_once __DIR__ . '/function.php';

initSession();
$zones = selectZones();
$basketItemsCount = basketCount();
$isLoggedIn = !empty($_SESSION['login']);

renderHeader('Главная', 'index', $basketItemsCount);
?>
<section class="hero-card">
    <h1 class="hero-title"><?= e(CLUB_NAME) ?></h1>
    <p class="hero-subtitle">
        Игровые компьютеры, зоны повышенного комфорта и приставки PlayStation 5 с онлайн-бронированием тарифов.
    </p>
    <?php if ($zones): ?>
        <ul class="zone-badges" aria-label="Доступные игровые зоны">
            <?php foreach ($zones as $zone): ?>
                <li class="zone-badge">
                    <a href="tariffs.php?zone=<?= (int)$zone['КодЗоны'] ?>">
                        <strong><?= e($zone['НазваниеЗоны']) ?></strong>
                        <span><?= (int)$zone['КоличествоМест'] ?> мест</span>
                    </a>
                </li>
            <?php endforeach; ?>
        </ul>
    <?php endif; ?>
</section>

<section class="body_form home-status">
    <?php if ($isLoggedIn): ?>
        <p class="auth-status">
            Вы вошли на сайт как <strong><?= e($_SESSION['login']) ?></strong>
            (<a class="logout_link" href="exit.php">выход</a>)
        </p>
    <?php else: ?>
        <p class="auth-status">
            Для сохранения истории броней в личном профиле
            <a class="check_link" href="login.php">войдите на сайт</a>
            или
            <a class="check_link" href="register.php">зарегистрируйтесь</a>.
            Вы также можете выбрать тариф и оформить бронь без регистрации.
        </p>
    <?php endif; ?>

    <p class="home-cta">
        <a class="check_link" href="tariffs.php">Перейти к каталогу тарифов</a>
    </p>
</section>
<?php
renderFooter();
