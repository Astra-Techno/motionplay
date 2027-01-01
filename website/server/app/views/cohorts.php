<?php
use Site\V1\Cohorts;
use Site\View;
?>
<div class="head"><h1>Groups of customers</h1><a class="button" href="?p=cohort">New group</a></div>
<?= View::page('games-tabs', ['on' => 'cohorts']) ?>
<p>A group gives its members a badge, such as "Founding Member". It opens no game and promises nothing by itself. What its members may play is given on the group's page, with a first and a last day.</p>
<?php if ($list === []): ?><p class="none big">No group yet. Founding members are a good first one.</p><?php else: ?>
  <table class="list">
    <thead><tr><th>Group</th><th>Badge</th><th>Who comes in by itself</th><th class="n">Members</th></tr></thead>
    <tbody>
      <?php foreach ($list as $c): ?>
        <tr>
          <td class="who"><a href="?p=cohort&amp;id=<?= $c['id'] ?>"><?= View::h($c['name']) ?></a><span><?= View::h($c['code']) ?></span></td>
          <td data-label="Badge"><?= View::h($c['badge']) ?></td>
          <td data-label="Comes in"><?= View::h(ucfirst(Cohorts::ruleWords($c['rule']))) ?></td>
          <td data-label="Members" class="n"><?= $c['members'] ?></td>
        </tr>
      <?php endforeach ?>
    </tbody>
  </table>
<?php endif ?>
