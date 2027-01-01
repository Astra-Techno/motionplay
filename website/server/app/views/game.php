<?php
use Site\{Contract, View};
use Site\Desk\Games;
use Site\V1\{Caller, Games as Catalogue};

$kinds = Contract::file('devices')['kinds'];
$n = static fn(int $many): string => $many === 1 ? '1 customer' : "$many customers";
?>
<p class="back"><a href="?p=games"><?= View::icon('back') ?>Games</a></p>
<div class="head">
  <div><h1><?= View::h($g['name']) ?></h1><p class="sub"><?= View::h(implode(' ', Games::meaning($g, $settings))) ?></p></div>
</div>

<?php if ($effect !== null): ?>
  <section class="<?= $effect['loses'] ? 'problem' : 'said' ?> effect" aria-labelledby="effect">
    <h2 id="effect">What this change does</h2>
    <p>Afterwards: <?= View::h(implode(' ', Games::meaning($form, $settings))) ?></p>
    <?php if (!$effect['loses']): ?>
      <p>Nobody loses the game. It is not saved yet.</p>
    <?php else: ?>
      <ul>
        <li><b><?= $n($effect['customers']) ?></b> of <?= $effect['of'] ?> with a signed-in device lose it on at least one of their devices. Guests play without an account, so nobody can count them.</li>
        <?php if ($effect['kinds'] !== []): ?><li>It ends on: <?= View::h(Games::kinds($effect['kinds'])) ?>.</li><?php endif ?>
        <?php if ($effect['older'] !== null): ?><li>Apps older than <?= View::h($effect['older']) ?> ask for an update first.</li><?php endif ?>
        <li>A device without the internet goes on until its offline document ends.</li>
      </ul>
    <?php endif ?>
  </section>
<?php endif ?>

<form method="post" class="form" action="<?= View::h(View::link('game', ['id' => $g['id']])) ?>">
  <?= View::form('game-save') ?><input type="hidden" name="id" value="<?= View::h($g['id']) ?>"><input type="hidden" name="stamp" value="<?= $stamp ?>">
  <fieldset><legend>Who can play</legend>
    <?= View::field('enabled', 'The game is on', $form['enabled'], ['type' => 'checkbox', 'help' => 'Off: nobody can play it, whatever plan or grant they have.']) ?>
    <?= View::field('access', 'Marked as', $form['access'], ['options' => Catalogue::ACCESS, 'help' => $settings['subscription_enabled'] ? '' : 'Subscriptions are off, so a premium game stays free for everybody. No player sees the mark.']) ?>
    <?= View::field('status', 'State', $form['status'], ['options' => Catalogue::STATES, 'help' => 'Beta is only a word for the team. Retired takes the game out of the app.']) ?>
    <?= View::field('early', 'Early access', $form['early'], ['type' => 'checkbox', 'help' => 'Only customers with an early access grant can play it. Guests cannot.']) ?>
    <?= View::field('promoUntil', 'Free for a while, up to and with', Games::lastDay($form['promoUntil']), ['type' => 'date', 'help' => 'Only matters for a premium game once there are subscriptions.']) ?>
  </fieldset>
  <fieldset><legend>Where it runs</legend>
    <div class="checks">
      <?php foreach (Caller::KINDS as $k): ?><label class="check"><input type="checkbox" name="devices[]" value="<?= $k ?>"<?= in_array($k, $ticked, true) ? ' checked' : '' ?>><span><?= View::h($kinds[$k]) ?></span></label><?php endforeach ?>
    </div>
    <?= View::field('minVersion', 'Least version of the app', $form['minVersion'] ?? '', ['maxlength' => 16, 'inputmode' => 'decimal', 'help' => 'For example 1.4. Empty: every version.']) ?>
    <?= View::field('order', 'Place in the menu', $form['order'], ['type' => 'number', 'min' => 1, 'max' => 999, 'help' => 'The smallest number comes first.']) ?>
  </fieldset>
  <fieldset><legend>Name and description</legend>
    <?= View::field('name', 'Name', $form['name'], ['required' => true, 'maxlength' => 60]) ?>
    <?= View::field('nameTa', 'Name in Tamil', $form['nameTa'], ['maxlength' => 120, 'lang' => 'ta', 'help' => 'Empty: the same name as in English.']) ?>
    <?= View::field('aboutEn', 'Description in English', $form['aboutEn'], ['type' => 'area', 'rows' => 3, 'maxlength' => 300]) ?>
    <?= View::field('aboutTa', 'Description in Tamil', $form['aboutTa'], ['type' => 'area', 'rows' => 3, 'maxlength' => 600, 'lang' => 'ta', 'help' => 'Empty: the English one.']) ?>
  </fieldset>
  <?php if ($effect !== null && $effect['loses']): ?>
    <input type="hidden" name="code" value="<?= $effect['code'] ?>">
    <?= View::field('sure', 'I have read what this change does, and I want it', false, ['type' => 'checkbox', 'help' => 'Counts for exactly this change. When you change something else, you are asked again.']) ?>
  <?php endif ?>
  <div class="line">
    <button class="button" type="submit">Save</button>
    <button class="button quiet" type="submit" name="look" value="1">Show what it does first</button>
  </div>
</form>
