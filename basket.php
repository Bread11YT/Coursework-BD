<?php
/**
 * Корзина выбранных тарифов.
 */

require_once __DIR__ . '/function.php';

initSession();

$items = myMainBasket();
$sum = 0.0;

renderHeader('Корзина', 'basket', count($items));
?>
<?php if (count($items) === 0): ?>
    <section class="body_form">
        <div class="message-card">
            <h1 class="signup_head">Корзина</h1>
            <p>Корзина пуста! Перейдите в <a class="check_link" href="tariffs.php">каталог</a> тарифов.</p>
        </div>
    </section>
<?php else: ?>
    <section class="body_form">
        <h1 id="basket-caption" class="signup_head">Выбранные тарифы</h1>
    </section>

    <div tabindex="0" role="region" aria-labelledby="basket-caption" class="table-wrapper">
        <table class="table table-basket">
            <thead>
                <tr>
                    <th scope="col">№</th>
                    <th scope="col">Наименование тарифа</th>
                    <th scope="col">Зона</th>
                    <th scope="col">Часов</th>
                    <th scope="col">Стоимость, руб.</th>
                    <th scope="col">Удаление</th>
                </tr>
            </thead>
            <tbody>
                <?php $i = 0; foreach ($items as $row): ?>
                    <?php $sum += (float)$row['СтоимостьТарифа']; ?>
                    <tr>
                        <td class="col-center"><?= ++$i ?></td>
                        <th scope="row" class="tariff-name-cell"><?= e($row['НазваниеТарифа']) ?></th>
                        <td><?= e($row['НазваниеЗоны']) ?></td>
                        <td class="col-center"><?= (int)$row['ДлительностьЧасов'] ?></td>
                        <td class="col-center col-price"><?= e(formatMoney($row['СтоимостьТарифа'])) ?></td>
                        <td class="col-center">
                            <a class="button" href="delete_from_basket.php?id=<?= (int)$row['id'] ?>">Удалить</a>
                        </td>
                    </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>

    <section class="body_form basket-summary">
        <p class="total-amount">Итого к оплате: <strong><?= e(formatMoney($sum)) ?> руб.</strong></p>
        <p>
            <a class="button_entry_reg" href="orderform.php">Оформить бронь</a>
        </p>
    </section>
<?php endif; ?>
<?php
renderFooter();
