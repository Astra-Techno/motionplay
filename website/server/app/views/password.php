<?php use Site\{Auth, View}; ?>
<h1>Choose a password</h1>
<form method="post">
  <?= View::form('password') ?>
  <?= View::field('new', 'New password', '', ['type' => 'password', 'autocomplete' => 'new-password', 'required' => true, 'minlength' => Auth::SHORTEST, 'help' => 'At least ' . Auth::SHORTEST . ' letters. A few words in a row are easy to remember.']) ?>
  <?= View::field('again', 'The same once more', '', ['type' => 'password', 'autocomplete' => 'new-password', 'required' => true]) ?>
  <button class="button" type="submit">Save</button>
</form>
