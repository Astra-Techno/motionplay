<?php
use Site\Desk\Search;
use Site\View;
?>
<div class="head"><h1>Search</h1></div>
<?= View::page('search-tabs', ['on' => 'search-pages', 'open' => $open, 'missing' => $missing]) ?>
<?php if ($missing) { return; }
$f = $filter + ['find' => '', 'kind' => '', 'show' => ''];
?>
<form class="filter" method="get" role="search">
  <input type="hidden" name="p" value="search-pages">
  <div class="line">
    <label class="search"><span class="hide">Search the pages</span><?= View::icon('search') ?><input type="search" name="find" value="<?= View::h($f['find']) ?>" placeholder="Name, address, title or description"></label>
    <label><span>Kind</span><select name="kind"><?= View::options(['' => 'All'] + Search::KINDS, $f['kind']) ?></select></label>
    <label><span>Show</span><select name="show"><?= View::options(['' => 'All', 'own' => 'With words from here', 'hidden' => 'Not for search'], $f['show']) ?></select></label>
    <button class="button quiet" type="submit">Show</button>
  </div>
</form>
<?php if ($list === []): ?><p class="none big">No page fits.</p><?php else: ?>
  <table class="list">
    <thead><tr><th>Page</th><th>Title in English</th><th>Title in Tamil</th><th>State</th></tr></thead>
    <tbody>
      <?php foreach ($list as $r): ?>
        <tr>
          <td class="who"><?php if ($r['open']): ?><a href="<?= View::h(View::link('search-page', ['at' => $r['group']])) ?>"><?= View::h($r['name']) ?></a><?php else: ?><b><?= View::h($r['name']) ?></b><?php endif ?><span><?= View::h($r['group']) ?></span></td>
          <td data-label="English"><?= View::h($r['titles']['en'] ?? '') ?></td>
          <td data-label="Tamil" lang="ta"><?= View::h($r['titles']['ta'] ?? '') ?></td>
          <td data-label="State"><?= match (true) {
              !$r['open'] => 'Not for search (in the code)',
              count($r['hidden']) === count($r['titles']) => 'Not for search',
              $r['hidden'] !== [] => 'Not for search in ' . implode(', ', $r['hidden']),
              $r['own'] => 'Words from here',
              default => 'As built',
          } ?><?= $r['waits'] ? ' <em class="tag">Not published</em>' : '' ?></td>
        </tr>
      <?php endforeach ?>
    </tbody>
  </table>
  <?= View::pages('search-pages', $filter, $n, $total, $size, ['Previous', 'Next']) ?>
<?php endif ?>
