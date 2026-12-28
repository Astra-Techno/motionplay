<?php use Site\View; ?>
<div class="head">
  <h1>Top 10</h1>
  <nav class="tabs" aria-label="Week">
    <?php if ($week > 0): ?><a href="?p=top10&amp;week=<?= $week - 1 ?>">Week before</a><?php endif ?>
    <?php if ($week < $now): ?><a href="?p=top10&amp;week=<?= $week + 1 ?>">Week after</a><?php endif ?>
  </nav>
</div>
<p><?= $week === $now ? 'This week' : "Week $week" ?>. Hiding a name takes it off the public list for the whole week. Words that nobody may use are under <a href="?p=settings&amp;tab=top10">Settings</a>.</p>
<?php if ($list === []): ?><p class="none big">Nobody has played yet.</p><?php else: ?>
  <table class="list">
    <thead><tr><th>Name</th><th>Played by</th><th class="n">Points</th><th class="n">Rounds</th><th></th></tr></thead>
    <tbody>
      <?php foreach ($list as $r): ?>
        <tr<?= $r['hidden'] ? ' class="off"' : '' ?>>
          <td class="who"><b><?= View::h($r['name']) ?></b><?= $r['hidden'] ? '<span>Hidden</span>' : '' ?></td>
          <td data-label="Played by"><?= $r['how'] === 'moves' ? 'Moving' : 'Tapping' ?></td>
          <td data-label="Points" class="n"><?= $r['points'] ?></td>
          <td data-label="Rounds" class="n"><?= $r['rounds'] ?></td>
          <td><form method="post"><?= View::form('top10-hide') ?><input type="hidden" name="id" value="<?= $r['id'] ?>"><input type="hidden" name="hidden" value="<?= $r['hidden'] ? '0' : '1' ?>"><button class="button quiet" type="submit"><?= $r['hidden'] ? 'Show' : 'Hide' ?></button></form></td>
        </tr>
      <?php endforeach ?>
    </tbody>
  </table>
<?php endif ?>
