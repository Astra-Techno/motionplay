<?php
use Site\Desk\{Chart, Figures};
use Site\V1;
use Site\View;

[$from, $to] = [$time['from'], $time['to']];
$tile = Figures::tile(...);
$number = Figures::number(...);
$share = static fn(?array $x, string $k, string $of) => $x === null ? [null, ''] : [Figures::share($x[$k], $x['of']), number_format($x[$k]) . ' of ' . number_format($x['of']) . " $of"];
$none = '<p class="none">No data yet.</p>';
$version = static fn(array $of) => array_map(static fn($k, $v) => [$k === '' ? 'None (browser or test build)' : (string) $k, $v['customer'], $v['install']], array_keys($of), $of);
$device = json_decode((string) json_encode(Site\Contract::file('devices')['kinds']), true);
$pairs = ['Customers', 'Guest installations'];
$was = static fn(?int $now, ?int $then): string => $now === null || $then === null ? '' : number_format($then) . ' in the time before';
$words = static fn(array $of): array => array_map(static fn($k, $n) => [ucfirst(strtr((string) $k, '_', ' ')), $n], array_keys($of), $of);
?>
<div class="head">
  <div><h1>Figures</h1><p class="sub"><?= View::day($from) . ($from === $to ? '' : ' to ' . View::day($to)) ?> · days in <?= View::h($f['zone']) ?></p></div>
</div>
<nav class="tabs" aria-label="Time">
  <?php foreach (['today' => 'Today', 'yesterday' => 'Yesterday', '7' => 'Last 7 days', '30' => 'Last 30 days', '90' => 'Last 90 days'] as $k => $w): ?>
    <a href="?p=figures&amp;time=<?= $k ?>"<?= (string) $k === $time['time'] ? ' aria-current="true"' : '' ?>><?= $w ?></a>
  <?php endforeach ?>
</nav>
<form class="line" method="get">
  <input type="hidden" name="p" value="figures"><input type="hidden" name="time" value="own">
  <label>From<input type="date" name="from" value="<?= $from ?>" required></label>
  <label>To<input type="date" name="to" value="<?= $to ?>" required></label>
  <button class="button quiet" type="submit">Show these days</button>
</form>
<?php if ($time['problem'] !== null): ?><p class="problem" role="alert"><?= View::h($time['problem']) ?></p><?php endif ?>
<?php if (!$on): ?><p class="hint">Figures are switched off for every app in the app's settings. Only what the accounts themselves say goes on.</p><?php endif ?>
<p class="small">Accounts, players, devices and guest installations are different things and are never added up. None of these numbers is a number of people.</p>

<section>
  <h2>Accounts</h2>
  <dl class="tiles">
    <?= $tile('registered', $number($f['registered'])), $tile('newToday', $number($f['newToday'])), $tile('players', $number($f['players'])), $tile('devices', $number($f['devices']), $f['devices'] === null ? 'known only up to today' : '') ?>
  </dl>
  <div class="charts">
    <section><h3><?= V1\Figures::WHAT['registrations'][0] ?></h3><?= Chart::lines('New customers each day', [['New customers', $f['registrations']]]) ?></section>
    <section><h3><?= V1\Figures::WHAT['months'][0] ?></h3><?= View::bars(array_map(static fn($m, $n) => [date('M Y', strtotime("$m-01")), $n], array_keys($f['months']), $f['months'])) ?></section>
  </div>
  <?= Figures::what(['registered', 'newToday', 'players', 'devices', 'registrations', 'months']) ?>
</section>

<section>
  <h2>Who plays</h2>
  <dl class="tiles">
    <?= $tile('day', $number($f['day']), 'customers'), $tile('week', $number($f['week']), 'customers'), $tile('month', $number($f['month']), 'customers'), $tile('guests', $number($f['guests']), $was($f['guests'], $f['before']['guests'])),
        $tile('visits', $number($f['visits']), $was($f['visits'], $f['before']['visits'])), $tile('appTime', $f['appTime'] === null ? null : Figures::long($f['appTime'])),
        $tile('returning', ...$share($f['returning'], 'back', 'customers')), $tile('returningGuests', ...$share($f['returningGuests'], 'back', 'installations')) ?>
  </dl>
  <div class="charts">
    <section><h3><?= V1\Figures::WHAT['daily'][0] ?></h3><?= $f['daily'] === null ? $none : Chart::lines('Active each day', [[$pairs[0], $f['daily']['customer']], [$pairs[1], $f['daily']['install']]]) ?></section>
    <section><h3><?= V1\Figures::WHAT['retention'][0] ?></h3>
      <table class="plain-table">
        <thead><tr><th></th><?php foreach ($pairs as $w): ?><th class="n"><?= $w ?></th><?php endforeach ?></tr></thead>
        <tbody>
          <?php foreach ([1 => 'The next day', 7 => 'After 7 days', 30 => 'After 30 days'] as $after => $w): ?>
            <tr><th scope="row"><?= $w ?></th><?php foreach (['customer', 'install'] as $kind): [$n, $under] = $share($f['retention'][$kind][$after], 'back', ''); ?><td class="n"><?= $n === null ? '<span class="none">no data yet</span>' : "<b>$n</b> <small>" . trim($under) . '</small>' ?></td><?php endforeach ?></tr>
          <?php endforeach ?>
        </tbody>
      </table>
    </section>
    <section id="versions"><h3><?= V1\Figures::WHAT['versions'][0] ?></h3><?= $f['versions'] === null ? $none : Chart::pairs($pairs, $version($f['versions'])) ?></section>
    <section><h3><?= V1\Figures::WHAT['kinds'][0] ?></h3><?= $f['kinds'] === null ? $none : Chart::pairs($pairs, array_map(static fn($k, $v) => [$device[$k] ?? $k, $v['customer'], $v['install']], array_keys($f['kinds']), $f['kinds'])) ?></section>
  </div>
  <?= Figures::what(['day', 'week', 'month', 'guests', 'returning', 'returningGuests', 'visits', 'appTime', 'daily', 'retention', 'versions', 'kinds']) ?>
</section>

<section>
  <h2>Games</h2>
  <dl class="tiles">
    <?= $tile('sessions', $number($f['sessions']), $was($f['sessions'], $f['before']['sessions'])), $tile('median', Figures::length($f['median'])), $tile('again', ...$share($f['again'], 'again', 'rounds')), $tile('duration', Figures::length($f['duration'])), $tile('completion', ...$share($f['completion'], 'done', 'rounds')) ?>
  </dl>
  <h3><?= V1\Figures::WHAT['games'][0] ?></h3>
  <?php if (!$f['games']): ?><?= $none ?><?php else: ?>
    <?= View::bars(array_map(static fn($g) => [$g['name'], $g['started']], $f['games'])) ?>
    <details><summary>As a table, with more</summary>
      <table class="list">
        <thead><tr><th>Game</th><th class="n">Started</th><th class="n">Played to the end</th><th class="n">Left before</th><th class="n">Average length</th></tr></thead>
        <tbody>
          <?php foreach ($f['games'] as $g): ?>
            <tr><td class="who"><b><?= View::h($g['name']) ?></b></td><td class="n" data-label="Started"><?= number_format($g['started']) ?></td><td class="n" data-label="To the end"><?= number_format($g['completed']) ?></td><td class="n" data-label="Left before"><?= number_format($g['left']) ?></td><td class="n" data-label="Length"><?= Figures::length($g['seconds']) ?? 'no data yet' ?></td></tr>
          <?php endforeach ?>
        </tbody>
      </table>
    </details>
  <?php endif ?>
  <div class="charts">
    <section><h3><?= V1\Figures::WHAT['exits'][0] ?></h3><?= $f['exits'] === null ? $none : View::bars($words($f['exits'])) ?></section>
    <section><h3><?= V1\Figures::WHAT['hard'][0] ?></h3><?= $f['hard'] === null ? $none : View::bars($words($f['hard'])) ?></section>
  </div>
  <?= Figures::what(['sessions', 'median', 'duration', 'completion', 'again', 'games', 'exits', 'hard']) ?>
</section>

<section id="voice">
  <h2>Voice control</h2>
  <?php if ($f['voice'] === null): ?><?= $none ?><?php else: $v = $f['voice']; ?>
    <dl class="tiles">
      <?= $tile('voice', number_format($v['of']), 'times'), $tile('voiceTime', $v['ms'] === null ? null : ($v['ms'] < 1000 ? number_format($v['ms']) . ' ms' : number_format($v['ms'] / 1000, 1) . ' s')) ?>
      <div><dt>Done</dt><dd<?= $v['of'] === 0 ? ' class="none">no data yet' : '>' . Figures::share($v['done'], $v['of']) ?></dd></div>
      <div><dt>Switched on</dt><dd><?= number_format($v['on']) ?></dd><dd class="small"><?= number_format($v['off']) ?> times off</dd></div>
    </dl>
    <div class="charts">
      <section><h3>What came of it</h3><?= View::bars($words($v['results'])) ?></section>
      <section><h3>Commands</h3><?= View::bars($words($v['said'])) ?></section>
      <section><h3>Language</h3><?= View::bars(array_map(static fn($k, $n) => [['en' => 'English', 'ta' => 'Tamil'][$k] ?? $k, $n], array_keys($v['langs']), $v['langs'])) ?></section>
    </div>
  <?php endif ?>
  <?= Figures::what(['voice', 'voiceTime']) ?>
</section>

<section>
  <h2>Camera and errors</h2>
  <dl class="tiles">
    <?= $tile('camera', ...$share($f['camera'], 'failed', 'tries')) ?>
    <div><dt>Errors</dt><dd<?= $f['errors'] === null ? ' class="none">no data yet' : '>' . number_format($f['errors']['total']) ?></dd></div>
  </dl>
  <div class="charts">
    <section><h3><?= V1\Figures::WHAT['errors'][0] ?></h3><?= $f['errors'] === null ? $none : Chart::lines('Errors each day', [['Errors', $f['errors']['days']]]) ?></section>
    <section><h3>Why the camera did not work</h3><?= empty($f['camera']['why']) ? ($f['camera'] === null ? $none : '<p class="none">It always worked.</p>') : View::bars(array_map(static fn($k, $n) => [ucfirst(strtr($k, '_', ' ')), $n], array_keys($f['camera']['why']), $f['camera']['why'])) ?></section>
    <?php if (!empty($f['errors']['codes'])): ?><section><h3>The most common errors</h3><?= View::bars(array_map(static fn($k, $n) => [(string) $k, $n], array_keys($f['errors']['codes']), $f['errors']['codes'])) ?></section><?php endif ?>
  </div>
  <?= Figures::what(['camera', 'errors']) ?>
</section>
