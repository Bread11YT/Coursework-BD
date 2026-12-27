<?php
/**
 * Каталог тарифов и фильтрация по игровым зонам.
 */

require_once __DIR__ . '/function.php';

initSession();

$zone = filter($_GET['zone'] ?? 0, 'i');
$tariffs = selectTariffs($zone);
$zones = selectZones();
$basketItems = myMainBasket();

renderHeader('Тарифы', 'tariffs', count($basketItems));
?>
<section class="body_form">
    <h1 id="tariffs-caption" class="signup_head">Игровые зоны</h1>
    <nav class="zone-filter" aria-label="Фильтр тарифов по игровым зонам">
        <a
            class="check_link<?= $zone === 0 ? ' is-active' : '' ?>"
            href="tariffs.php"
            <?= $zone === 0 ? 'aria-current="true"' : '' ?>
        >Все тарифы</a>
        <?php foreach ($zones as $z): ?>
            <?php $zId = (int)$z['КодЗоны']; ?>
            <a
                class="check_link<?= $zone === $zId ? ' is-active' : '' ?>"
                href="tariffs.php?zone=<?= $zId ?>"
                <?= $zone === $zId ? 'aria-current="true"' : '' ?>
            ><?= e($z['НазваниеЗоны']) ?></a>
        <?php endforeach; ?>
    </nav>
</section>

<?php if (!$tariffs): ?>
    <section class="body_form">
        <div class="message-card">
            <p>Для выбранной игровой зоны тарифы пока не добавлены.</p>
        </div>
    </section>
<?php else: ?>
    <div tabindex="0" role="region" aria-labelledby="tariffs-caption" class="table-wrapper">
        <table class="table table-tariffs">
            <thead>
                <tr>
                    <th scope="col">№</th>
                    <th scope="col">Наименование тарифа</th>
                    <th scope="col">Зона</th>
                    <th scope="col">Часов</th>
                    <th scope="col">Стоимость, руб.</th>
                    <th scope="col">Запись</th>
                </tr>
            </thead>
            <tbody>
                <?php $i = 0; foreach ($tariffs as $t): ?>
                    <tr>
                        <td class="col-center"><?= ++$i ?></td>
                        <th scope="row" class="tariff-name-cell">
                            <span class="tariff-title"><?= e($t['НазваниеТарифа']) ?></span>
                            <?php if (!empty($t['Описание'])): ?>
                                <span class="tariff-desc"><?= e($t['Описание']) ?></span>
                            <?php endif; ?>
                        </th>
                        <td><?= e($t['НазваниеЗоны']) ?></td>
                        <td class="col-center"><?= (int)$t['ДлительностьЧасов'] ?></td>
                        <td class="col-center col-price"><?= e(formatMoney($t['СтоимостьТарифа'])) ?></td>
                        <td class="col-center">
                            <a class="button" href="add2basket.php?id=<?= (int)$t['КодТарифа'] ?>">Добавить</a>
                        </td>
                    </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>
<?php endif; ?>
<?php
renderFooter();
