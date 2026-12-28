<?php
use Site\{Auth, Contract, Labels, Leads, Settings, View};

$pick = static fn(string $list, string $label, callable $words) => ['' => $label] + array_combine(Contract::list($list), array_map($words, Contract::list($list)));
$f = $filter + ['find' => '', 'stage' => '', 'form' => '', 'setup' => '', 'category' => '', 'solution' => '', 'country' => '', 'owner' => '', 'from' => '', 'to' => '', 'due' => '', 'show' => ''];
$more = array_filter(array_intersect_key($filter, array_flip(['solution', 'setup', 'country', 'owner', 'from', 'to'])));
$spam = $f['show'] === 'spam';
?>
<div class="head">
  <h1><?= $spam ? 'Spam' : 'Enquiries' ?></h1>
  <?php if (Auth::may($user, 'export') && $total > 0): ?>
    <form method="post"><?= View::form('export') ?>
      <?php foreach ($filter as $k => $v): ?><input type="hidden" name="<?= View::h($k) ?>" value="<?= View::h($v) ?>"><?php endforeach ?>
      <button class="button quiet" type="submit"><?= View::icon('download') ?>Export <?= $total ?> as a table</button>
    </form>
  <?php endif ?>
</div>

<nav class="tabs" aria-label="Which ones">
  <?php foreach ([['All', []], ['New', ['stage' => 'new']], ['Open', ['stage' => 'open']], ['Due', ['due' => '1']], ['Quick', ['form' => 'quick']], ['Won', ['stage' => 'won']], ['Lost', ['stage' => 'lost']], ['Spam', ['show' => 'spam']]] as [$words, $q2]):
      $on = array_diff_key(array_intersect_key($filter, array_flip(['stage', 'form', 'due', 'show'])), []) == $q2; ?>
    <a href="<?= View::h(View::link('leads', $q2)) ?>"<?= $on ? ' aria-current="true"' : '' ?>><?= $words ?></a>
  <?php endforeach ?>
</nav>

<form class="filter" method="get" role="search">
  <input type="hidden" name="p" value="leads">
  <?php foreach (['due', 'show'] as $k): if ($f[$k] !== ''): ?><input type="hidden" name="<?= $k ?>" value="<?= View::h($f[$k]) ?>"><?php endif; endforeach ?>
  <div class="line">
    <label class="search"><span class="hide">Search</span><?= View::icon('search') ?><input type="search" name="find" value="<?= View::h($f['find']) ?>" placeholder="Name, company, city, phone or reference"></label>
    <label><span class="hide">Stage</span><select name="stage"><?= View::options(['' => 'Any stage', 'open' => 'Open'] + Labels::STAGES, $f['stage']) ?></select></label>
    <label><span class="hide">Who they are</span><select name="category"><?= View::options($pick('categories', 'Anybody', Labels::category(...)), $f['category']) ?></select></label>
    <button class="button" type="submit">Search</button>
  </div>
  <details<?= $more ? ' open' : '' ?>>
    <summary>More filters</summary>
    <div class="line">
      <label>Interested in<select name="solution"><?= View::options($pick('solutions', 'Anything', Labels::solution(...)), $f['solution']) ?></select></label>
      <label>Installation<select name="setup"><?= View::options($pick('setups', 'Any', Labels::setup(...)), $f['setup']) ?></select></label>
      <label>Form<select name="form"><?= View::options(['' => 'Either', 'quick' => 'Quick enquiry', 'full' => 'Detailed form'], $f['form']) ?></select></label>
      <label>Country<select name="country"><?= View::options(['' => 'Any'] + array_combine($countries, array_map(Labels::country(...), $countries)), $f['country']) ?></select></label>
      <?php if (Auth::may($user, 'all')): ?><label>Given to<select name="owner"><?= View::options(['' => 'Anybody', 'none' => 'Nobody yet'] + $people, $f['owner']) ?></select></label><?php endif ?>
      <label>From<input type="date" name="from" value="<?= View::h($f['from']) ?>"></label>
      <label>To<input type="date" name="to" value="<?= View::h($f['to']) ?>"></label>
    </div>
  </details>
</form>

<?php if ($list === []): ?>
  <p class="none big"><?= $filter === [] ? 'No enquiry has come yet. New ones show up here as soon as somebody sends the form.' : 'Nothing fits this search.' ?></p>
<?php else: ?>
  <table class="list">
    <thead><tr><th>Who</th><th>They are</th><th>Place</th><th>Stage</th><th>Follow up</th><th>Given to</th><th>Received</th></tr></thead>
    <tbody>
      <?php foreach ($list as $r): $late = $r['follow_up_on'] !== null && $r['follow_up_on'] <= Settings::today(); ?>
        <tr>
          <td class="who"><a href="?p=lead&amp;id=<?= $r['id'] ?>"><?= View::h($r['name']) ?></a><?= View::quick($r['form']) ?><span><?= View::h($r['company'] !== '' ? $r['company'] : $r['reference']) ?></span></td>
          <td data-label="They are"><?= View::h(Labels::category($r['category'])) ?></td>
          <td data-label="Place"><?= View::h(implode(', ', array_filter([$r['city'], $r['country'] === 'IN' ? $r['region'] : Labels::country($r['country'])]))) ?></td>
          <td data-label="Stage"><?= View::stage($r['stage']) ?></td>
          <td data-label="Follow up"<?= $late ? ' class="late"' : '' ?>><?= View::day($r['follow_up_on']) ?></td>
          <td data-label="Given to"><?= View::h($r['owner'] ?? '') ?></td>
          <td data-label="Received"><?= View::ago($r['created_at']) ?></td>
        </tr>
      <?php endforeach ?>
    </tbody>
  </table>
  <?= View::pages('leads', $filter, $n, $total, Leads::PAGE) ?>
<?php endif ?>
