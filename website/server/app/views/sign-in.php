<?php use Site\View; ?>
<h1>Sign in</h1>
<form method="post">
  <?= View::form('sign-in') ?>
  <?= View::field('email', 'E-mail', '', ['type' => 'email', 'autocomplete' => 'username', 'required' => true, 'autofocus' => true]) ?>
  <?= View::field('password', 'Password', '', ['type' => 'password', 'autocomplete' => 'current-password', 'required' => true]) ?>
  <button class="button" type="submit">Sign in</button>
</form>
<p class="small">Forgot your password? An owner can make you a new link under People.</p>
