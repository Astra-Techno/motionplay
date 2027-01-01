<?php use Site\View; ?>
<div class="head"><div><h1>Second step</h1><p class="sub">A code from an app on your phone, for pages about customers and the apps</p></div></div>
<?php if ($made): ?>
  <section class="made" role="status">
    <p><b>It is on. Write down these spare codes now.</b> Each one works once, when your phone is not at hand. They are not shown again. Keep them on paper, not in your mail.</p>
    <p><code><?= nl2br(View::h($made), false) ?></code></p>
  </section>
  <p><a class="button" href="?p=overview">I have written them down</a></p>
<?php elseif (!$on): ?>
  <section>
    <ol class="steps">
      <li>1. Install an authenticator app on your phone, for example Google Authenticator, Microsoft Authenticator or Aegis.</li>
      <li>2. On this phone: <a href="<?= View::h($link) ?>">open the key in the app</a>. On another device: choose "Enter a setup key" in the app and type this key, time-based:<br><code><?= View::h($key) ?></code></li>
      <li>3. Type the code that the app shows, and your password.</li>
    </ol>
    <form method="post" class="grid narrow">
      <?= View::form('step-on') ?>
      <input type="hidden" name="sealed" value="<?= View::h($sealed) ?>">
      <?= View::field('code', 'Code from the app', '', ['inputmode' => 'numeric', 'autocomplete' => 'one-time-code', 'maxlength' => 7, 'required' => true]) ?>
      <?= View::field('old', 'Your password', '', ['type' => 'password', 'autocomplete' => 'current-password', 'required' => true]) ?>
      <button class="button" type="submit">Switch it on</button>
    </form>
  </section>
<?php elseif (!$done): ?>
  <section>
    <form method="post" class="grid narrow">
      <?= View::form('step') ?>
      <?= View::field('code', 'Code from the app', '', ['autocomplete' => 'one-time-code', 'maxlength' => 12, 'required' => true, 'autofocus' => true, 'help' => 'Six digits, or one of your spare codes.']) ?>
      <button class="button" type="submit">Go on</button>
    </form>
    <p class="small">Phone and spare codes gone? An owner can reset it under People. The only owner uses the setup key in config.php, as for a lost password.</p>
  </section>
<?php else: ?>
  <section>
    <p>It is on, and done for this session. Spare codes left: <b><?= (int) $left ?></b>.</p>
    <p>For a new phone or new spare codes, take it away here and set it up again.</p>
    <form method="post" class="grid narrow">
      <?= View::form('step-off') ?>
      <?= View::field('old', 'Your password', '', ['type' => 'password', 'autocomplete' => 'current-password', 'required' => true]) ?>
      <button class="button quiet" type="submit">Take it away</button>
    </form>
  </section>
<?php endif ?>
