<?php
use Site\{Auth, Contract, Settings, V1, View};
use Site\Desk\Feedback;

$f = $filter + array_fill_keys(Feedback::FILTERS, '');
$kinds = Contract::file('devices')['kinds'];
$more = array_intersect_key($filter, array_flip(['game', 'device', 'version', 'rating', 'owner']));
?>
<div class="head">
  <h1>Feedback</h1>
  <?php if (Auth::may($user, 'export') && $total > 0): ?>
    <form method="post"><?= View::form('feedback-export') ?>
      <?php foreach ($filter as $k => $v): ?><input type="hidden" name="<?= View::h($k) ?>" value="<?= View::h($v) ?>"><?php endforeach ?>
      <button class="button quiet" type="submit"><?= View::icon('download') ?>Export <?= $total ?> as a table</button>
    </form>
  <?php endif ?>
</div>
<?= View::page('feedback-tabs', ['at' => 'feedback']) ?>
<nav class="tabs" aria-label="Which ones">
  <?php foreach ([['All', []], ['New', ['state' => 'new']], ['Open', ['state' => 'open']], ['Want an answer', ['state' => 'open', 'answer' => '1']], ['Problems', ['kind' => 'problem']], ['Rated poor', ['rating' => '1']]] as [$words, $q2]): ?>
    <a href="<?= View::h(View::link('feedback', $q2)) ?>"<?= $filter == $q2 ? ' aria-current="true"' : '' ?>><?= $words ?></a>
  <?php endforeach ?>
</nav>
<form class="filter" method="get" role="search">
  <input type="hidden" name="p" value="feedback">
  <?php if ($f['answer'] !== ''): ?><input type="hidden" name="answer" value="1"><?php endif ?>
  <div class="line">
    <label class="search"><span class="hide">Search</span><?= View::icon('search') ?><input type="search" name="text" value="<?= View::h($f['text']) ?>" placeholder="Words in the message"></label>
    <label><span class="hide">State</span><select name="state"><?= View::options(['' => 'Any state', 'open' => 'Open'] + V1\Feedback::STATES, $f['state']) ?></select></label>
    <label><span class="hide">Kind</span><select name="kind"><?= View::options(['' => 'Any kind'] + V1\Feedback::KINDS, $f['kind']) ?></select></label>
    <label><span class="hide">About</span><select name="category"><?= View::options(['' => 'About anything'] + V1\Feedback::CATEGORIES, $f['category']) ?></select></label>
    <button class="button" type="submit">Search</button>
  </div>
  <details<?= $more ? ' open' : '' ?>>
    <summary>More filters</summary>
    <div class="line">
      <label>Game<select name="game"><?= View::options(['' => 'Any'] + $games, $f['game']) ?></select></label>
      <label>Device<select name="device"><?= View::options(['' => 'Any'] + $kinds, $f['device']) ?></select></label>
      <label>Version<select name="version"><?= View::options(['' => 'Any'] + array_combine($versions, $versions), $f['version']) ?></select></label>
      <label>Stars<select name="rating"><?= View::options(['' => 'Any'] + array_combine(range(1, 5), Contract::file('feedback')['ratings']), $f['rating']) ?></select></label>
      <label>Given to<select name="owner"><?= View::options(['' => 'Anybody'] + $team, $f['owner']) ?></select></label>
    </div>
  </details>
</form>
<?php if ($list === []): ?>
  <p class="none big"><?= $filter === [] ? 'Nobody has written yet.' : 'Nothing fits this search.' ?></p>
<?php else: ?>
  <table class="list">
    <thead><tr><th>Message</th><th>Stars</th><th>About</th><th>Game</th><th>State</th><th>Given to</th><th>Received</th></tr></thead>
    <tbody>
      <?php foreach ($list as $r): $words = mb_strimwidth(str_replace("\n", ' ', $r['words']), 0, 110, '…'); ?>
        <tr>
          <td class="who"><a href="?p=feedback-item&amp;id=<?= $r['id'] ?>"><?= View::h($words !== '' ? $words : ($r['rating'] !== null ? Feedback::stars($r['rating']) : 'Without words')) ?></a><?= $r['customer_id'] !== null ? '<em class="tag">Wants an answer</em>' : '' ?><span><?= View::h(V1\Feedback::KINDS[$r['kind']] ?? $r['kind']) ?><?= $r['child'] ? ', from a child' : '' ?></span></td>
          <td data-label="Stars"><?= $r['rating'] === null ? '' : (int) $r['rating'] . ' of 5' ?></td>
          <td data-label="About"><?= View::h(V1\Feedback::CATEGORIES[$r['category']] ?? $r['category']) ?></td>
          <td data-label="Game"><?= View::h($games[$r['game_id']] ?? $r['game_id']) ?></td>
          <td data-label="State"><?= View::h(V1\Feedback::STATES[$r['state']] ?? $r['state']) ?></td>
          <td data-label="Given to"><?= View::h($r['owner'] ?? '') ?></td>
          <td data-label="Received"><?= $r['child'] ? View::day(substr($r['created_at'], 0, 10)) : View::ago($r['created_at']) ?></td>
        </tr>
      <?php endforeach ?>
    </tbody>
  </table>
  <?= View::pages('feedback', $filter, $n, $total, $size) ?>
<?php endif ?>
