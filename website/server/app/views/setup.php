<?php use Site\{Actions, Auth, Db, Migrations, View}; $there = Migrations::done() !== [] && Auth::owners() > 0; ?>
<h1><?= $there ? 'Get in again' : 'Set up the dashboard' ?></h1>
<?php if ($old = Db::tooOld((string) Db::value('SELECT VERSION()'))): ?>
  <p class="problem" role="alert"><?= View::h($old) ?></p>
<?php elseif (!Actions::mayRepair()): ?>
  <p>Open <code>config.php</code> in the private folder on your hosting and write a long text of your own at <code>setup_key</code> (16 letters or more). Then load this page again.</p>
<?php else: ?>
  <p><?= $there
      ? 'Type the e-mail of an owner and a new password. Everybody else stays as they are.'
      : 'This makes the tables in your database and your own account, the first owner.' ?></p>
  <form method="post">
    <?= View::form('setup') ?>
    <?= View::field('key', 'Setup key', '', ['type' => 'password', 'autocomplete' => 'off', 'required' => true, 'help' => 'The text at setup_key in config.php.']) ?>
    <?= View::field('name', 'Your name', '', ['autocomplete' => 'name', 'required' => true, 'maxlength' => 80]) ?>
    <?= View::field('email', 'Your e-mail', '', ['type' => 'email', 'autocomplete' => 'username', 'required' => true]) ?>
    <?= View::field('new', 'New password', '', ['type' => 'password', 'autocomplete' => 'new-password', 'required' => true, 'minlength' => Auth::SHORTEST, 'help' => 'At least ' . Auth::SHORTEST . ' letters. Only you know it: it is kept as a one-way code.']) ?>
    <?= View::field('again', 'The same once more', '', ['type' => 'password', 'autocomplete' => 'new-password', 'required' => true]) ?>
    <button class="button" type="submit"><?= $there ? 'Save' : 'Set up' ?></button>
  </form>
<?php endif ?>
