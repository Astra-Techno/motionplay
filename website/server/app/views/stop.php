<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= Site\View::h($title) ?></title>
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="<?= Site\View::asset('admin.css') ?>">
</head>
<body class="outside">
  <main class="door">
    <h1><?= Site\View::h($title) ?></h1>
    <p><?= Site\View::h($words) ?></p>
    <p><a href="?p=overview">To the dashboard</a></p>
  </main>
</body>
</html>
