<?php use Site\{Settings, View}; ?>
<div class="head"><h1>Activity log</h1></div>
<p>Who signed in, exported, deleted or changed something. What happened to an enquiry stands on its own page.</p>
<table class="list">
  <thead><tr><th>When</th><th>Who</th><th>What</th><th>About</th><th>From</th></tr></thead>
  <tbody>
    <?php foreach ($list as $r): ?>
      <tr><td class="who"><?= Settings::time($r['created_at']) ?></td><td data-label="Who"><?= View::h($r['who'] ?: 'Not signed in') ?></td><td data-label="What"><?= View::h($r['what']) ?></td><td data-label="About"><?= View::h(implode(' · ', array_filter([$r['about'], $r['words']]))) ?></td><td data-label="From"><?= View::h($r['address']) ?></td></tr>
    <?php endforeach ?>
  </tbody>
</table>
<?= View::pages('audit', [], $n, $total, 50) ?>
