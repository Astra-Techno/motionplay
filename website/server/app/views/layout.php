<?php
use Site\{Auth, Labels, Settings, View};

$menu = [
    ['overview', 'Overview', 'home', ''],
    ['leads', 'Enquiries', 'inbox', ''],
    ['demos', 'Demos', 'calendar', ''],
    ['quotes', 'Quotations', 'file', ''],
    ['mails', 'E-mails', 'mail', 'mails'],
    ['top10', 'Top 10', 'star', 'top10'],
    ['people', 'People', 'people', 'people'],
    ['settings', 'Settings', 'sliders', 'settings'],
    ['audit', 'Activity log', 'list', 'audit'],
];
// Lines of the parts about players and games: [page, words, icon, right, page it belongs under].
foreach (Site\Admin::ofParts('MENU') as $one) {
    $menu[] = $one;
}
$here = ['lead' => 'leads', 'demo' => 'demos', 'quote' => 'quotes'][$p] ?? Site\Admin::ofParts('UNDER')[$p] ?? $p;
$titles = array_column($menu, 1, 0) + ['account' => 'Your account', 'tables' => 'Update'];
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= View::h($titles[$here] ?? '') ?> · <?= View::h(Settings::brand()) ?></title>
  <link rel="preload" href="assets/Inter-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="<?= Site\View::asset('admin.css') ?>">
  <script src="<?= Site\View::asset('admin.js') ?>" defer></script>
</head>
<body>
  <a class="skip" href="#main">To the content</a>
  <header class="side">
    <p class="brand"><?= View::h(Settings::brand()) ?></p>
    <button class="menu-button" type="button" aria-expanded="false" aria-controls="menu"><?= View::icon('menu') ?>Menu</button>
    <div id="menu">
      <nav aria-label="Dashboard">
        <?php foreach ($menu as [$to, $words, $icon, $needs]): if ($needs !== '' && !Auth::may($user, $needs)) { continue; } ?>
          <a href="?p=<?= $to ?>"<?= $here === $to ? ' aria-current="page"' : '' ?>><?= View::icon($icon) ?><?= $words ?></a>
        <?php endforeach ?>
      </nav>
      <div class="me">
        <a href="?p=account"<?= $p === 'account' ? ' aria-current="page"' : '' ?>><b><?= View::h($user['name']) ?></b><span><?= Labels::role($user['role']) ?></span></a>
        <form method="post" action="?p=overview"><?= View::form('sign-out') ?><button type="submit" class="plain">Sign out</button></form>
      </div>
    </div>
  </header>
  <main id="main">
    <?php if (Settings::get('inventedData') === true): ?><p class="invented">Invented test data. The figures and customers here were made up by a script on a developer's computer.</p><?php endif ?>
    <?php if ($said): ?><p class="said" role="status"><?= View::h($said) ?></p><?php endif ?>
    <?php if ($problem): ?><p class="problem" role="alert"><?= View::h($problem) ?></p><?php endif ?>
    <?= $body ?>
  </main>
</body>
</html>
