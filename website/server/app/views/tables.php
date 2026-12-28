<?php use Site\{Auth, View}; ?>
<h1>The database needs a step</h1>
<p>A newer version of the dashboard is on the server. It needs <?= count($open) === 1 ? 'one change' : count($open) . ' changes' ?> in the tables.</p>
<?php if (Auth::may($user, 'settings')): ?>
  <p>Make a copy of the database in your hosting panel first (Export in phpMyAdmin). Then press the button.</p>
  <ul><?php foreach ($open as $name): ?><li><code><?= View::h($name) ?></code></li><?php endforeach ?></ul>
  <form method="post"><?= View::form('tables') ?><button class="button" type="submit">Update the tables</button></form>
<?php else: ?>
  <p>Please ask an owner to sign in and do it.</p>
<?php endif ?>
