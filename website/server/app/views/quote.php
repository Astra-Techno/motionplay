<?php
use Site\{Labels, Money, Settings, View};

$draft = $quote['state'] === 'draft';
$id = (int) $quote['id'];
$cur = $quote['currency'];
// After a refusal: the lines as they were typed.
$rows = $quote['items'];
if (is_array(View::$typed['words'] ?? null)) {
    $rows = [];
    foreach (View::$typed['words'] as $i => $w) {
        $of = static fn(string $k) => is_string(View::$typed[$k][$i] ?? null) ? View::$typed[$k][$i] : '';
        $rows[] = ['kind' => $of('kind'), 'words' => is_string($w) ? $w : '', 'quantity' => $of('quantity'), 'price' => $of('price'), 'optional' => $of('optional') === '1', 'typed' => true];
    }
}
$blank = ['kind' => 'hardware', 'words' => '', 'quantity' => '1', 'price' => '', 'optional' => false, 'typed' => true];
if ($draft && !isset(View::$typed['words'])) {
    array_push($rows, ...array_fill(0, $rows === [] ? 4 : 1, $blank));
}
$sums = $quote['sums'];
?>
<p class="back"><a href="?p=lead&amp;id=<?= $quote['enquiry_id'] ?>"><?= View::icon('back') ?><?= View::h($quote['customer']) ?></a></p>
<div class="head">
  <div><h1>Quotation <?= View::h($quote['number']) ?></h1><p class="sub"><?= Labels::quoteState($quote['state']) ?>, <?= View::h(Money::show($sums['total'], $cur)) ?></p></div>
  <div class="line">
    <a class="button quiet" href="?p=quote-print&amp;id=<?= $id ?>" target="_blank" rel="noopener"><?= View::icon('download') ?>Open to print or save as PDF</a>
    <?php foreach (['draft' => ['sent' => 'Mark as sent'], 'sent' => ['accepted' => 'Accepted', 'declined' => 'Declined']][$quote['state']] ?? [] as $to => $words): ?>
      <form method="post"><?= View::form('quote-state') ?><input type="hidden" name="id" value="<?= $id ?>"><input type="hidden" name="state" value="<?= $to ?>">
        <button class="button<?= $to === 'declined' ? ' quiet' : '' ?>" type="submit"><?= $words ?></button></form>
    <?php endforeach ?>
  </div>
</div>
<?php if ($draft): ?><p class="small">Save first. Mark it as sent when the customer has it: after that it cannot be changed.</p><?php endif ?>

<form method="post">
  <fieldset<?= $draft ? '' : ' disabled' ?>>
    <legend class="hide">Quotation</legend>
    <?= View::form('quote-save') ?><input type="hidden" name="id" value="<?= $id ?>">
    <table class="items" data-items>
      <thead><tr><th>What</th><th>Kind</th><th class="n">How many</th><th class="n">Price each (<?= $cur ?>)</th><th>Optional</th></tr></thead>
      <tbody>
        <?php foreach (array_values($rows) as $i => $r): ?>
          <tr>
            <td data-label="What"><input name="words[<?= $i ?>]" value="<?= View::h($r['words']) ?>" maxlength="300" aria-label="What, line <?= $i + 1 ?>"></td>
            <td data-label="Kind"><select name="kind[<?= $i ?>]" aria-label="Kind, line <?= $i + 1 ?>"><?= View::options(Labels::ITEM_KINDS, (string) $r['kind']) ?></select></td>
            <td data-label="How many"><input class="n" name="quantity[<?= $i ?>]" value="<?= View::h(isset($r['typed']) ? $r['quantity'] : rtrim(rtrim($r['quantity'], '0'), '.')) ?>" inputmode="decimal" aria-label="How many, line <?= $i + 1 ?>"></td>
            <td data-label="Price each"><input class="n" name="price[<?= $i ?>]" value="<?= View::h(isset($r['typed']) ? $r['price'] : Money::typed((int) $r['price'])) ?>" inputmode="decimal" aria-label="Price, line <?= $i + 1 ?>"></td>
            <td data-label="Optional"><input type="checkbox" name="optional[<?= $i ?>]" value="1"<?= $r['optional'] ? ' checked' : '' ?> aria-label="Optional, line <?= $i + 1 ?>"></td>
          </tr>
        <?php endforeach ?>
      </tbody>
    </table>
    <?php if ($draft): ?><p><button class="button quiet" type="button" data-add-item hidden>Add a line</button> <span class="small">Empty lines are left out. Optional ones are shown, but not part of the total.</span></p><?php endif ?>

    <div class="two">
      <div class="grid">
        <?= View::field('discount', "Discount ($cur)", $quote['discount'] ? Money::typed((int) $quote['discount']) : '', ['inputmode' => 'decimal']) ?>
        <?= View::field('valid_until', 'Valid until', $quote['valid_until'], ['type' => 'date', 'required' => true]) ?>
        <?= View::field('tax_name', 'Tax', $quote['tax_name'], ['maxlength' => 30]) ?>
        <?= View::field('tax_rate', 'Tax in percent', Money::typed((int) $quote['tax_rate']), ['inputmode' => 'decimal']) ?>
      </div>
      <dl class="sums">
        <div><dt>Sum</dt><dd><?= View::h(Money::show($sums['net'], $cur)) ?></dd></div>
        <?php if ($sums['discount']): ?><div><dt>Discount</dt><dd>-<?= View::h(Money::show($sums['discount'], $cur)) ?></dd></div><?php endif ?>
        <?php if ($quote['tax_rate']): ?><div><dt><?= View::h($quote['tax_name'] ?: 'Tax') ?> <?= Money::typed((int) $quote['tax_rate']) ?> %</dt><dd><?= View::h(Money::show($sums['tax'], $cur)) ?></dd></div><?php endif ?>
        <div class="total"><dt>Total</dt><dd><?= View::h(Money::show($sums['total'], $cur)) ?></dd></div>
      </dl>
    </div>
    <div class="two">
      <?= View::field('bill_to', 'For', $quote['bill_to'], ['type' => 'area', 'rows' => 5, 'maxlength' => 500]) ?>
      <?= View::field('notes', 'Note above the terms', $quote['notes'], ['type' => 'area', 'rows' => 5, 'maxlength' => 2000]) ?>
    </div>
    <?= View::field('terms', 'Terms', $quote['terms'], ['type' => 'area', 'rows' => 6, 'maxlength' => 3000]) ?>
    <?php if ($draft): ?><button class="button" type="submit">Save</button><?php endif ?>
  </fieldset>
</form>
