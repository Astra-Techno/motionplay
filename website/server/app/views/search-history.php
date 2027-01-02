<?php
use Site\Seo\{Store, Values};
use Site\View;
?>
<div class="head"><h1>Search</h1></div>
<?= View::page('search-tabs', ['on' => 'search-history', 'open' => $open, 'missing' => $missing]) ?>
<?php if ($missing) { return; } ?>
<p>Each time something was published from here. Going back publishes the earlier version at once, as a new one; nothing is lost from this list. The newest <?= Store::MOST ?> are kept.</p>
<?php if ($past === []): ?><p class="none big">Nothing has been published from here yet.</p><?php else: ?>
  <table class="list">
    <thead><tr><th class="n">Version</th><th>What changed</th><th>By</th><th>When</th><th></th></tr></thead>
    <tbody>
      <?php foreach ($past as $i => $h): $what = $h['what'] === [] ? ['The start: the website\'s own words.'] : $h['what']; $n = (int) $h['n']; ?>
        <tr>
          <td data-label="Version" class="n"><?= $n ?></td>
          <td class="who"><?php foreach (array_slice($what, 0, 4) as $w): ?><div><?= View::h($w) ?></div><?php endforeach ?>
            <?php if (count($what) > 4): ?><details><summary>And <?= count($what) - 4 ?> more</summary><?php foreach (array_slice($what, 4) as $w): ?><div><?= View::h($w) ?></div><?php endforeach ?></details><?php endif ?></td>
          <td data-label="By"><?= View::h($h['who'] ?? '') ?></td>
          <td data-label="When"><?= View::ago((string) $h['at']) ?></td>
          <td><?php if ($i === 0): ?>Online now<?php elseif (Values::read($h['values']) !== $live): ?>
            <form method="post" action="?p=search-history"><?= View::form('search-back') ?><input type="hidden" name="n" value="<?= $n ?>">
              <?php if ($ask === $n): ?><?= View::field('sure', 'Throw away what is saved and not online', false, ['type' => 'checkbox', 'key' => "-$n"]) ?><?php endif ?>
              <button class="button quiet" type="submit">Go back to this<span class="hide">, version <?= $n ?></span></button></form>
          <?php else: ?>Same as now<?php endif ?></td>
        </tr>
      <?php endforeach ?>
    </tbody>
  </table>
<?php endif ?>
