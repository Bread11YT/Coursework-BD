<?php
/**
 * Просмотр и отмена броней текущего посетителя.
 */

require_once __DIR__ . '/function.php';

initSession();

$bookings = myBookings(session_id());
$basketItemsCount = basketCount();

renderHeader('Мои брони', 'bookings', $basketItemsCount);
?>
<section class="body_form">
    <h1 id="bookings-caption" class="signup_head">Мои брони</h1>
</section>

<?php if (count($bookings) === 0): ?>
    <section class="body_form">
        <div class="message-card">
            <p>У вас пока нет оформленных броней. Перейдите в <a class="check_link" href="tariffs.php">каталог тарифов</a>, чтобы выбрать место.</p>
        </div>
    </section>
<?php else: ?>
    <div tabindex="0" role="region" aria-labelledby="bookings-caption" class="table-wrapper">
        <table class="table table-bookings">
            <thead>
                <tr>
                    <th scope="col">№</th>
                    <th scope="col">Клиент</th>
                    <th scope="col">Тариф</th>
                    <th scope="col">Сотрудник</th>
                    <th scope="col">Стоимость, руб.</th>
                    <th scope="col">Дата начала</th>
                    <th scope="col">Статус</th>
                    <th scope="col">Отмена</th>
                </tr>
            </thead>
            <tbody>
                <?php $i = 0; foreach ($bookings as $row): ?>
                    <?php
                    $ts = strtotime((string)$row['ДатаБрони']);
                    $formattedDate = $ts !== false ? date('d.m.Y H:i', $ts) : (string)$row['ДатаБрони'];
                    ?>
                    <tr>
                        <td class="col-center"><?= ++$i ?></td>
                        <th scope="row" class="tariff-name-cell"><?= e($row['Клиент']) ?></th>
                        <td><?= e($row['НазваниеТарифа']) ?></td>
                        <td><?= e($row['Сотрудник']) ?></td>
                        <td class="col-center col-price"><?= e(formatMoney($row['ИтоговаяСтоимость'])) ?></td>
                        <td class="col-center"><?= e($formattedDate) ?></td>
                        <td class="col-center">
                            <span class="status-badge status-<?= e($row['Статус']) ?>">
                                <?= e($row['Статус']) ?>
                            </span>
                        </td>
                        <td class="col-center">
                            <a class="button" href="delete_from_booking.php?id=<?= (int)$row['КодБрони'] ?>">Отменить</a>
                        </td>
                    </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>
<?php endif; ?>
<?php
renderFooter();
