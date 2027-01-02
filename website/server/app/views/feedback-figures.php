<?php
use Site\{Contract, V1, View};
use Site\Desk\Feedback;

$kinds = Contract::file('devices')['kinds'];
$stars = Contract::file('feedback')['ratings'];
$game = static fn(string $id): string => $id === '' ? 'No game in particular' : ($games[$id] ?? $id);
?>
<div class="head"><div><h1>Feedback</h1><p class="sub"><?= View::day($time['from']) ?> to <?= View::day($time['to']) ?></p></div></div>
<?= View::page('feedback-tabs', ['at' => 'feedback-figures']) ?>
<nav class="tabs" aria-label="Time">
  <?php foreach (['7' => 'Last 7 days', '30' => 'Last 30 days', '90' => 'Last 90 days'] as $k => $w): ?>
    <a href="?p=feedback-figures&amp;time=<?= $k ?>"<?= (string) $k === $time['time'] ? ' aria-current="true"' : '' ?>><?= $w ?></a>
  <?php endforeach ?>
</nav>
<dl class="tiles">
  <div><dt>Messages</dt><dd><?= number_format($s['n']) ?></dd></div>
  <div><dt>Average rating</dt><dd<?= $s['average'] === null ? ' class="none">no data yet' : '>' . number_format($s['average'], 1) . ' of 5' ?></dd><dd class="small"><?= number_format($s['rated']) ?> ratings</dd></div>
  <div><dt>Poor or fair</dt><dd><?= number_format($s['low']) ?></dd></div>
  <div><dt>Open now</dt><dd><?= number_format($s['open']) ?></dd><dd class="small">of any time</dd></div>
</dl>
<p class="small">An average of a game, a version or a device shows from <?= V1\Feedback::LEAST ?> ratings on. Fewer say nothing.</p>
<div class="charts">
  <section><h2>Ratings</h2><?= $s['rated'] === 0 ? '<p class="none">No data yet.</p>' : View::bars(array_map(static fn($n, $i) => [$stars[$i - 1], $n], $s['stars'], array_keys($s['stars']))) ?></section>
  <section><h2>Comes again and again</h2>
    <?php if ($s['often'] === []): ?><p class="none">Nothing was named three times or more.</p><?php else: ?>
      <?= View::bars(array_map(static fn($o) => [(V1\Feedback::CATEGORIES[$o['category']] ?? $o['category']) . ', ' . $game($o['game']), $o['n'], View::link('feedback', array_filter(['category' => $o['category'], 'game' => $o['game']]))], $s['often'])) ?>
      <p class="small">Problems and ratings of poor or fair, by game and subject.</p>
    <?php endif ?>
  </section>
</div>
<section><h2>Games</h2><?= Feedback::table('Game', $s['games'], $game, 'game') ?></section>
<section><h2>Subjects</h2><?= Feedback::table('About', $s['categories'], static fn(string $c): string => V1\Feedback::CATEGORIES[$c] ?? $c, 'category') ?></section>
<section><h2>Versions of the app</h2><?= Feedback::table('Version', $s['versions'], static fn(string $v): string => $v === '' ? 'None (browser, test build or a child)' : $v, 'version') ?></section>
<section><h2>Devices</h2><?= Feedback::table('Device', $s['devices'], static fn(string $d): string => $kinds[$d] ?? $d, 'device') ?></section>
