<?php
use Site\{Labels, Money, Quotes, Settings, View};

$h = View::h(...);
$cur = $quote['currency'];
$sums = $quote['sums'];
$draft = $quote['state'] === 'draft';
$brand = $draft ? Settings::brand() : $quote['brand'];
$seller = $draft ? Settings::get('quotes.seller') : $quote['seller'];
$main = array_filter($quote['items'], static fn($i) => !$i['optional']);
$extra = array_filter($quote['items'], static fn($i) => (bool) $i['optional']);
$rows = static function (array $items) use ($h, $cur): void {
    foreach ($items as $i): ?>
      <tr><td><?= $h($i['words']) ?><small><?= Labels::itemKind($i['kind']) ?></small></td><td class="n"><?= $h(rtrim(rtrim($i['quantity'], '0'), '.')) ?></td><td class="n"><?= $h(Money::digits((int) $i['price'], $cur)) ?></td><td class="n"><?= $h(Money::digits(Quotes::line($i), $cur)) ?></td></tr>
<?php endforeach;
};
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= $h($quote['number']) ?></title>
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="<?= Site\View::asset('admin.css') ?>">
  <script src="<?= Site\View::asset('admin.js') ?>" defer></script>
</head>
<body class="paper">
  <p class="tools"><button class="button" type="button" data-print>Print or save as PDF</button> <a href="?p=quote&amp;id=<?= $quote['id'] ?>">Back</a></p>
  <article>
    <header>
      <div><p class="brand"><?= $h($brand) ?></p><p><?= nl2br($h($seller)) ?></p></div>
      <div class="n"><h1>Quotation</h1><p><?= $h($quote['number']) ?><?= $quote['state'] === 'draft' ? ' (draft)' : '' ?><br><?= Settings::time($quote['created_at'], 'j F Y') ?><br>Valid until <?= date('j F Y', strtotime($quote['valid_until'])) ?></p></div>
    </header>
    <p class="to"><small>For</small><br><?= nl2br($h($quote['bill_to'])) ?></p>
    <table>
      <thead><tr><th>What</th><th class="n">How many</th><th class="n">Price (<?= $cur ?>)</th><th class="n">Amount (<?= $cur ?>)</th></tr></thead>
      <tbody><?php $rows($main) ?></tbody>
      <tfoot>
        <tr><td colspan="3">Sum</td><td class="n"><?= $h(Money::digits($sums['net'], $cur)) ?></td></tr>
        <?php if ($sums['discount']): ?><tr><td colspan="3">Discount</td><td class="n">-<?= $h(Money::digits($sums['discount'], $cur)) ?></td></tr><?php endif ?>
        <?php if ($quote['tax_rate']): ?><tr><td colspan="3"><?= $h($quote['tax_name'] ?: 'Tax') ?> <?= Money::typed((int) $quote['tax_rate']) ?> %</td><td class="n"><?= $h(Money::digits($sums['tax'], $cur)) ?></td></tr><?php endif ?>
        <tr class="total"><td colspan="3">Total</td><td class="n"><?= $h(Money::show($sums['total'], $cur)) ?></td></tr>
      </tfoot>
    </table>
    <?php if ($extra): ?><h2>If you wish, not part of the total</h2><table><tbody><?php $rows($extra) ?></tbody></table><?php endif ?>
    <?php if ($quote['notes'] !== ''): ?><p><?= nl2br($h($quote['notes'])) ?></p><?php endif ?>
    <?php if ($quote['terms'] !== ''): ?><h2>Terms</h2><p class="small"><?= nl2br($h($quote['terms'])) ?></p><?php endif ?>
  </article>
</body>
</html>
