<?php
use Site\Desk\Games;
use Site\V1\Games as Catalogue;
use Site\View;
?>
<div class="head"><h1>Games</h1></div>
<?= View::page('games-tabs', ['on' => 'games']) ?>
<?php if (!$settings['subscription_enabled']): ?><p class="said">Subscriptions are off. Every game that is on is free, also one that is marked premium. The mark is only a note for later, and no player sees it.</p><?php endif ?>
<table class="list named">
  <thead><tr><th class="n">Place</th><th>Game</th><th>On</th><th>Marked</th><th>Devices</th><th>Least version</th><th>What it means now</th><th>Last changed</th></tr></thead>
  <tbody>
    <?php foreach ($list as $g): $on = $g['enabled'] && $g['status'] !== 'retired'; ?>
      <tr<?= $on ? '' : ' class="off"' ?>>
        <td data-label="Place" class="n"><?= $g['order'] ?></td>
        <td class="who"><a href="<?= View::h(View::link('game', ['id' => $g['id']])) ?>"><?= View::h($g['name']) ?></a><?= $g['status'] === 'released' ? '' : '<em class="tag">' . Catalogue::STATES[$g['status']] . '</em>' ?> <?= $g['early'] ? '<em class="tag">Early access</em>' : '' ?></td>
        <td data-label="On"><?= $g['enabled'] ? 'On' : 'Off' ?></td>
        <td data-label="Marked"><?= Catalogue::ACCESS[$g['access']] ?></td>
        <td data-label="Devices"><?= $g['devices'] === [] ? 'All' : View::h(Games::kinds($g['devices'])) ?></td>
        <td data-label="Least version"><?= View::h($g['minVersion'] ?? 'Any') ?></td>
        <td data-label="Now"><?= View::h(implode(' ', Games::meaning($g, $settings))) ?></td>
        <td data-label="Last changed"><?= View::ago(strtr($g['updatedAt'], ['T' => ' ', 'Z' => ''])) ?></td>
      </tr>
    <?php endforeach ?>
  </tbody>
</table>
<p class="small">A new game comes into this list with an update of the server, before the app that holds it is published. Until then the app says that it is not available.</p>
