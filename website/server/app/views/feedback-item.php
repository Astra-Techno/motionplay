<?php
use Site\{Auth, Contract, Settings, V1, View};
use Site\Desk\Feedback;

$who = ['team' => 'Answer', 'customer' => 'They wrote', 'note' => 'Note for the team'];
$named = ['readings' => 'Body readings each second', 'fps' => 'Pictures each second', 'modelMs' => 'Body model, milliseconds', 'tier' => 'Quality of the picture', 'input' => 'Played with', 'lost' => 'Times nobody was seen', 'memory' => 'Memory, GB (about)', 'cores' => 'Processor cores', 'error' => 'Last error', 'width' => 'Screen width', 'height' => 'Screen height', 'renderer' => 'Drawn with'];
?>
<p class="back"><a href="?p=feedback"><?= View::icon('back') ?>Feedback</a></p>
<div class="head"><div><h1><?= View::h(V1\Feedback::KINDS[$f['kind']] ?? $f['kind']) ?></h1>
  <p class="sub"><?= View::h(implode(' · ', array_filter([
      V1\Feedback::CATEGORIES[$f['category']] ?? $f['category'], $games[$f['game_id']] ?? $f['game_id'], Feedback::stars($f['rating']),
      $f['child'] ? 'From a child, on ' . View::day(substr($f['created_at'], 0, 10)) : Settings::time($f['created_at']),
  ]))) ?></p></div></div>

<div class="two">
  <section>
    <h2>What they wrote</h2>
    <?php if ($f['words'] === ''): ?><p class="none">No words.</p><?php else: ?><p lang="<?= $f['lang'] === 'ta' ? 'ta' : 'en' ?>"><?= nl2br(View::h($f['words']), false) ?></p><?php endif ?>
    <p class="small"><?= View::h(Contract::file('devices')['kinds'][$f['device_kind']] ?? $f['device_kind']) ?><?= $f['app_version'] === '' ? '' : ', version ' . View::h($f['app_version']) ?>, app in <?= $f['lang'] === 'ta' ? 'Tamil' : 'English' ?></p>
    <?php if ($details !== []): ?>
      <details><summary>About the device, as they agreed to send it</summary>
        <table class="plain-table"><tbody><?php foreach ($details as $k => $v): ?><tr><th scope="row"><?= View::h($named[$k] ?? $k) ?></th><td><?= View::h($v) ?></td></tr><?php endforeach ?></tbody></table>
      </details>
    <?php endif ?>
    <?php if ($f['customer'] === null): ?><p class="small">Nobody knows who wrote this, so it cannot be answered.</p>
    <?php elseif (Auth::may($user, 'customers')): ?><p><a href="?p=customer&amp;id=<?= (int) $f['customer_id'] ?>">The customer who wrote this</a></p>
    <?php else: ?><p class="small">Written by a customer with an account.</p><?php endif ?>
  </section>
  <section>
    <h2>Work on it</h2>
    <form method="post" class="form" action="?p=feedback-item&amp;id=<?= $f['id'] ?>"><?= View::form('feedback-work') ?><input type="hidden" name="id" value="<?= $f['id'] ?>">
      <?= View::field('state', 'State', $f['state'], ['options' => V1\Feedback::STATES, 'help' => $f['customer'] === null ? '' : '"Resolved" tells the customer by mail that there is news.']) ?>
      <?= View::field('owner', 'Given to', $f['owner_id'] ?? '', ['options' => ['' => 'Nobody yet'] + $team + ($f['owner_id'] === null ? [] : [$f['owner_id'] => $f['owner']])]) ?>
      <?= View::field('issue', 'Link to the issue', $f['issue'], ['maxlength' => 300, 'placeholder' => 'https://', 'inputmode' => 'url']) ?>
      <button class="button" type="submit">Save</button>
    </form>
    <?php if ($f['issue'] !== ''): ?><p><a href="<?= View::h($f['issue']) ?>" rel="noopener noreferrer" target="_blank">Open the issue</a></p><?php endif ?>
  </section>
</div>

<section>
  <h2>Since then</h2>
  <?php if ($words === []): ?><p class="none">Nothing yet.</p><?php endif ?>
  <?php foreach ($words as $w): ?>
    <article class="look<?= $w['by_whom'] === 'note' ? ' note' : '' ?>">
      <p class="small"><b><?= $who[$w['by_whom']] ?? '' ?></b><?= $w['name'] === null ? '' : ', ' . View::h($w['name']) ?> · <?= Settings::time($w['created_at']) ?></p>
      <p><?= nl2br(View::h($w['words']), false) ?></p>
    </article>
  <?php endforeach ?>
</section>
<div class="two">
  <?php if ($f['customer'] !== null): ?>
    <section><h2>Answer</h2>
      <form method="post" class="form" action="?p=feedback-item&amp;id=<?= $f['id'] ?>"><?= View::form('feedback-answer') ?><input type="hidden" name="id" value="<?= $f['id'] ?>">
        <?= View::field('words', 'Your answer', '', ['type' => 'area', 'rows' => 5, 'maxlength' => 2000, 'required' => true, 'key' => '-answer', 'help' => 'They read it in the app. A short mail tells them that there is an answer, without its words.']) ?>
        <button class="button" type="submit">Send the answer</button></form>
    </section>
  <?php endif ?>
  <section><h2>Note for the team</h2>
    <form method="post" class="form" action="?p=feedback-item&amp;id=<?= $f['id'] ?>"><?= View::form('feedback-note') ?><input type="hidden" name="id" value="<?= $f['id'] ?>">
      <?= View::field('words', 'Note', '', ['type' => 'area', 'rows' => 5, 'maxlength' => 2000, 'required' => true, 'key' => '-note', 'help' => 'No customer ever sees it.']) ?>
      <button class="button quiet" type="submit">Add the note</button></form>
  </section>
</div>
