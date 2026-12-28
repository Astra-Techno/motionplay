<?php
use Site\{Db, Labels, Settings, View};

$table = static function (array $rows): void { ?>
  <table class="list">
    <thead><tr><th>Customer</th><th>When</th><th>Where</th><th>Who does it</th><th>How it went</th></tr></thead>
    <tbody>
      <?php foreach ($rows as $r): ?>
        <tr>
          <td class="who"><a href="?p=demo&amp;id=<?= $r['id'] ?>"><?= View::h($r['customer']) ?></a><span><?= View::h($r['company'] !== '' ? $r['company'] : $r['reference']) ?></span></td>
          <td data-label="When"><?= Settings::time($r['starts_at'], 'D j M Y, H:i') ?></td>
          <td data-label="Where"><?= View::h(Labels::demoHow($r['how'])) ?><?= $r['place'] !== '' ? '<span>' . View::h($r['place']) . '</span>' : '' ?></td>
          <td data-label="Who does it"><?= View::h($r['person'] ?? '') ?></td>
          <td data-label="How it went"<?= $r['state'] === 'planned' && $r['starts_at'] < Db::now() ? ' class="late"' : '' ?>><?= $r['state'] === 'planned' && $r['starts_at'] < Db::now() ? 'Not written yet' : View::h(Labels::demoState($r['state'])) ?></td>
        </tr>
      <?php endforeach ?>
    </tbody>
  </table>
<?php } ?>
<div class="head"><h1>Demos</h1></div>
<section>
  <h2>Planned</h2>
  <?php if ($planned === []): ?><p class="none">No demo is planned. Plan one on the page of an enquiry.</p><?php else: $table($planned); endif ?>
</section>
<?php if ($past !== []): ?><section><h2>Before</h2><?php $table($past) ?></section><?php endif ?>
