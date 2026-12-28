<?php use Site\{Labels, Money, Settings, View}; ?>
<div class="head"><h1>Quotations</h1></div>
<?php if ($list === []): ?>
  <p class="none big">No quotation yet. Start one on the page of an enquiry.</p>
<?php else: ?>
  <table class="list">
    <thead><tr><th>Number</th><th>Customer</th><th class="n">Total</th><th>State</th><th>Valid until</th></tr></thead>
    <tbody>
      <?php foreach ($list as $r): $old = $r['state'] === 'sent' && $r['valid_until'] < Settings::today(); ?>
        <tr>
          <td class="who"><a href="?p=quote&amp;id=<?= $r['id'] ?>"><?= View::h($r['number']) ?></a></td>
          <td data-label="Customer"><?= View::h($r['company'] !== '' ? $r['company'] : $r['customer']) ?></td>
          <td data-label="Total" class="n"><?= View::h(Money::show($r['sums']['total'], $r['currency'])) ?></td>
          <td data-label="State"><?= Labels::quoteState($r['state']) ?></td>
          <td data-label="Valid until"<?= $old ? ' class="late"' : '' ?>><?= View::day($r['valid_until']) ?></td>
        </tr>
      <?php endforeach ?>
    </tbody>
  </table>
  <?= View::pages('quotes', [], $n, $total, 25) ?>
<?php endif ?>
