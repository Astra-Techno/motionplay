<?php
use Site\Desk\Games;
use Site\V1\AppSettings;
use Site\View;

$ways = array_keys(array_filter(['e-mail' => $signIn['email'], 'Google on the website' => $signIn['googleWeb'], 'Google in the app' => $signIn['googleApp']]));
$sentence = static fn(string $change): string => preg_replace_callback('/^(\w+): /', static fn($m) => (Games::WORDS[$m[1]][0] ?? $m[1]) . ': ', $change);
?>
<div class="head"><h1>App settings</h1></div>
<p>They count for every installed app, also for those on people's televisions, the next time it asks. Ways to sign in that are set up: <?= $ways === [] ? '<b>none yet</b>' : View::h(implode(', ', $ways)) ?>.</p>
<?php if ($taken !== []): ?>
  <section class="problem effect" aria-labelledby="effect">
    <h2 id="effect">What this change takes away</h2>
    <ul><?php foreach ($taken as $w): ?><li><?= View::h($w) ?></li><?php endforeach ?></ul>
  </section>
<?php endif ?>
<form method="post" class="form" action="?p=app-settings">
  <?= View::form('app-settings-save') ?><input type="hidden" name="version" value="<?= $version ?>">
  <?php foreach (Games::WORDS as $name => [$label, $help]): $locked = $schema[$name]['locked'] ?? false; ?>
    <?= $schema[$name]['type'] === 'boolean'
        ? View::field($name, $label, $form[$name], ['type' => 'checkbox', 'help' => $help, 'disabled' => $locked])
        : View::field($name, $label, $form[$name] ?? '', ['maxlength' => 16, 'inputmode' => $schema[$name]['type'] === 'number' ? 'numeric' : 'decimal', 'help' => $help]) ?>
  <?php endforeach ?>
  <?= View::field('note', 'Why, for the history', '', ['maxlength' => 200]) ?>
  <?php if (($typed['do'] ?? '') === 'app-settings-save'): ?><?= View::field('sure', 'I have read what this change takes away, and I want it', false, ['type' => 'checkbox']) ?><?php endif ?>
  <button class="button" type="submit">Save</button>
</form>

<section>
  <h2>History</h2>
  <table class="list">
    <thead><tr><th class="n">Version</th><th>What changed</th><th>By</th><th>When</th><th></th></tr></thead>
    <tbody>
      <?php foreach ($history as $h): ?>
        <tr>
          <td data-label="Version" class="n"><?= $h['version'] ?></td>
          <td class="who"><?php foreach ($h['changes'] as $w): ?><div><?= View::h($sentence($w)) ?></div><?php endforeach ?><span><?= View::h($h['note']) ?></span></td>
          <td data-label="By"><?= View::h($h['by']) ?></td>
          <td data-label="When"><?= View::ago($h['at']) ?></td>
          <td><?php if ($h['version'] === $version): ?>Holds now<?php elseif (AppSettings::differences($now, $h['values']) !== []): ?>
            <form method="post" action="?p=app-settings"><?= View::form('app-settings-back') ?><input type="hidden" name="version" value="<?= $h['version'] ?>">
              <?php if ($backTo === $h['version']): ?><?= View::field('sure', 'Yes, I want that', false, ['type' => 'checkbox', 'key' => "-{$h['version']}"]) ?><?php endif ?>
              <button class="button quiet" type="submit">Back to this one</button></form>
          <?php endif ?></td>
        </tr>
      <?php endforeach ?>
    </tbody>
  </table>
</section>
