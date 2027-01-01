<?php
use Site\V1\CustomerBook;
use Site\View;

$f = $filter + ['find' => '', 'status' => '', 'provider' => '', 'plan' => '', 'cohort' => '', 'tv' => '', 'from' => '', 'to' => '', 'sort' => 'new'];
$more = array_filter(array_intersect_key($filter + $wrong, array_flip(['provider', 'plan', 'cohort', 'tv', 'from', 'to'])));
$n = number_format(...);
$narrow = array_diff_key($filter, ['sort' => 1]) !== [];
?>
<div class="head">
  <div><h1>Customers</h1><p class="sub"><?= $counts['accounts'] === 1 ? '1 account' : "{$n($counts['accounts'])} accounts" ?>, <?= $n($counts['paused']) ?> of them paused. <?= $counts['deleted'] === 0 ? 'None was ever deleted' : ($counts['deleted'] === 1 ? '1 more was deleted' : "{$n($counts['deleted'])} more were deleted") ?>.</p></div>
</div>
<p>People who opened an account to play. A family is one account with several players. Guests play without one, so they are not here; the page Figures counts them.</p>

<form class="filter" method="get" role="search">
  <input type="hidden" name="p" value="customers">
  <div class="line">
    <label class="search"><span class="hide">Search</span><?= View::icon('search') ?><input type="search" name="find" maxlength="160" value="<?= View::h($f['find']) ?>" placeholder="E-mail, name or customer number"></label>
    <label><span class="hide">State</span><select name="status"><?= View::options(['' => 'Any state'] + CustomerBook::STATUS, $f['status']) ?></select></label>
    <label><span class="hide">Order</span><select name="sort"><?= View::options(CustomerBook::SORTS, $f['sort']) ?></select></label>
    <button class="button" type="submit">Search</button>
  </div>
  <details<?= $more ? ' open' : '' ?>>
    <summary>More filters</summary>
    <div class="line">
      <label>Signs in with<select name="provider"><?= View::options(['' => 'Either'] + CustomerBook::PROVIDERS, $f['provider']) ?></select></label>
      <label>Plan<select name="plan"><?= View::options(['' => 'Any'] + $plans, $f['plan']) ?></select></label>
      <label>Group<select name="cohort"><?= View::options(['' => 'Any'] + $cohorts, $f['cohort']) ?></select></label>
      <label>On a TV<select name="tv"><?= View::options(['' => 'All', '1' => 'Signed in on a TV now'], $f['tv']) ?></select></label>
      <label>Opened from<input type="date" name="from" value="<?= View::h($f['from']) ?>"></label>
      <label>to<input type="date" name="to" value="<?= View::h($f['to']) ?>"></label>
    </div>
  </details>
</form>

<?php if ($wrong !== []): ?>
  <p class="problem" role="alert">This filter cannot be used: <?= View::h(implode(', ', array_keys($wrong))) ?>. The days have to be real ones, the first before the last. Nobody is shown until it is changed.</p>
<?php elseif ($found['items'] === []): ?>
  <p class="none big"><?= $narrow ? 'Nobody fits this search.' : 'Nobody has opened an account yet.' ?></p>
<?php else: ?>
  <?php if ($narrow): ?><p><b><?= $n($found['total']) ?></b> <?= $found['total'] === 1 ? 'fits' : 'fit' ?> this search.</p><?php endif ?>
  <table class="list">
    <thead><tr><th>Customer</th><th>State</th><th>Signs in with</th><th>Plan</th><th>On a TV</th><th>Account since</th><th>Last seen</th></tr></thead>
    <tbody>
      <?php foreach ($found['items'] as $c): ?>
        <tr<?= $c['status'] === 'active' ? '' : ' class="off"' ?>>
          <td class="who"><a href="<?= View::h(View::link('customer', ['id' => $c['number']])) ?>"><?= View::h($c['name'] !== '' ? $c['name'] : $c['email']) ?></a><?php foreach ($c['badges'] as $b): ?><em class="tag"><?= View::h($b) ?></em> <?php endforeach ?><?= $c['name'] !== '' ? '<span>' . View::h($c['email']) . '</span>' : '' ?></td>
          <td data-label="State"><?= View::h(CustomerBook::STATUS[$c['status']] ?? $c['status']) ?></td>
          <td data-label="Signs in with"><?= View::h(implode(', ', array_map(static fn(string $p): string => CustomerBook::PROVIDERS[$p] ?? $p, $c['providers']))) ?></td>
          <td data-label="Plan"><?= View::h($plans[$c['plan']] ?? $c['plan']) ?></td>
          <td data-label="On a TV"><?= $c['onTv'] ? 'Yes' : 'No' ?></td>
          <td data-label="Since"><?= View::ago($c['createdAt']) ?></td>
          <td data-label="Last seen"><?= $c['lastSeenAt'] === null ? 'Not yet' : View::ago($c['lastSeenAt']) ?></td>
        </tr>
      <?php endforeach ?>
    </tbody>
  </table>
  <?= View::pages('customers', $filter, $found['page'], $found['total'], $found['per'], ['Back', 'Next']) ?>
<?php endif ?>
