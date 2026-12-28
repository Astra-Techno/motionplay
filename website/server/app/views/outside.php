<?php use Site\View; ?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= ['sign-in' => 'Sign in', 'setup' => 'Set up', 'password' => 'Choose a password'][$p] ?></title>
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="<?= Site\View::asset('admin.css') ?>">
  <script src="<?= Site\View::asset('admin.js') ?>" defer></script>
</head>
<body class="outside">
  <main class="door">
    <?php if ($said): ?><p class="said" role="status"><?= View::h($said) ?></p><?php endif ?>
    <?php if ($problem): ?><p class="problem" role="alert"><?= View::h($problem) ?></p><?php endif ?>
    <?= $body ?>
  </main>
</body>
</html>
