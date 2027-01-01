<?php use Site\{Auth, Desk\Step, View}; ?>
<div class="head"><div><h1>Your account</h1><p class="sub"><?= View::h($user['email']) ?></p></div></div>
<div class="two">
  <section>
    <h2>Change your password</h2>
    <form method="post">
      <?= View::form('password') ?>
      <?= View::field('old', 'Present password', '', ['type' => 'password', 'autocomplete' => 'current-password', 'required' => true]) ?>
      <?= View::field('new', 'New password', '', ['type' => 'password', 'autocomplete' => 'new-password', 'required' => true, 'minlength' => Auth::SHORTEST, 'help' => 'At least ' . Auth::SHORTEST . ' letters.']) ?>
      <?= View::field('again', 'The same once more', '', ['type' => 'password', 'autocomplete' => 'new-password', 'required' => true]) ?>
      <button class="button" type="submit">Change it</button>
    </form>
  </section>
  <section>
    <h2>Signed in on</h2>
    <ul class="people">
      <?php foreach ($sessions as $s): ?><li><p><?= View::h(View::device($s['device'])) ?></p><em><?= $s['code'] === $user['code'] ? 'this one' : View::ago($s['seen_at']) ?></em></li><?php endforeach ?>
    </ul>
    <?php if (count($sessions) > 1): ?><form method="post"><?= View::form('end-sessions') ?><button class="button quiet" type="submit">Sign out everywhere else</button></form><?php endif ?>
    <p class="small">You are signed out after two hours without a click, and after twelve hours in any case.</p>
  </section>
  <section>
    <h2>Second step</h2>
    <?php if (Step::isOn((int) $user['id'])): ?>
      <p>On: pages about customers and the apps ask for a code from your phone once in each session.</p>
      <p><a class="button quiet" href="?p=step">Spare codes, or take it away</a></p>
    <?php else: ?>
      <p>Not set up. Pages about customers and the apps need a code from an app on your phone.</p>
      <p><a class="button quiet" href="?p=step">Set it up</a></p>
    <?php endif ?>
  </section>
</div>
