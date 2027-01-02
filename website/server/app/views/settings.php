<?php
use Site\{Config, Contract, Labels, Settings, SettingsForm, View};

$fields = SettingsForm::fields($tab);
?>
<div class="head"><h1>Settings</h1></div>
<nav class="tabs" aria-label="Settings">
  <?php foreach (SettingsForm::TABS as $k => $w): ?><a href="?p=settings&amp;tab=<?= $k ?>"<?= $k === $tab ? ' aria-current="true"' : '' ?>><?= $w ?></a><?php endforeach ?>
</nav>

<?php if ($tab === 'file'): ?>
  <p>Most settings show on the website at once. The name, the colours and the contact in the finished pages are written when the website is built. Titles and descriptions of single pages have a place of their own: <a href="?p=search">Search</a>.</p>
  <p>Download this file and give it to the next build: <code>node tools/build.mjs --settings settings.json</code></p>
  <p><a class="button" href="?p=settings-file"><?= View::icon('download') ?>Download settings.json</a></p>

<?php elseif ($tab === 'calculator'):
    $list = Contract::list('currencies');
    $cur = in_array($q['currency'] ?? '', $list, true) ? $q['currency'] : (Settings::get('currency') ?: 'INR');
    $now = Settings::get('calculator')[$cur] ?? [];
    $models = Contract::list('calculatorModels'); ?>
  <p>The numbers that the calculator starts with. An empty field keeps the website's own example.</p>
  <nav class="tabs" aria-label="Currency"><?php foreach ($list as $c): ?><a href="?p=settings&amp;tab=calculator&amp;currency=<?= $c ?>"<?= $c === $cur ? ' aria-current="true"' : '' ?>><?= $c ?></a><?php endforeach ?></nav>
  <form method="post">
    <?= View::form('settings') ?><input type="hidden" name="currency" value="<?= $cur ?>">
    <table class="items">
      <thead><tr><th></th><?php foreach ($models as $m): ?><th><?= Labels::model($m) ?></th><?php endforeach ?></tr></thead>
      <tbody>
        <?php foreach (Labels::INPUTS as $k => $w): ?>
          <tr><th scope="row"><?= $w ?></th>
            <?php foreach ($models as $m): $typed = View::$typed["$m-$k"] ?? null; ?><td data-label="<?= Labels::model($m) ?>"><input class="n" name="<?= "$m-$k" ?>" value="<?= View::h(is_string($typed) ? $typed : ($now[$m][$k] ?? '')) ?>" inputmode="decimal" aria-label="<?= $w ?>, <?= Labels::model($m) ?>"></td><?php endforeach ?>
          </tr>
        <?php endforeach ?>
      </tbody>
    </table>
    <?= View::field('first', "Visitors see $cur first", Settings::get('currency') === $cur, ['type' => 'checkbox']) ?>
    <button class="button" type="submit">Save</button>
  </form>

<?php elseif ($tab === 'packages'):
    $now = Settings::get('packages'); ?>
  <p>What the website says about each installation. An empty field keeps the website's own words. Write only what you have tried yourself.</p>
  <form method="post">
    <?= View::form('settings') ?>
    <div class="three">
      <?php foreach (SettingsForm::PACKAGES as $id => $title): ?>
        <fieldset><legend><?= $title ?></legend>
          <?php foreach (SettingsForm::PACKAGE_FIELDS as $k => $w): ?><?= View::field("$id-$k", $w, $now[$id][$k] ?? '', ['maxlength' => 200]) ?><?php endforeach ?>
        </fieldset>
      <?php endforeach ?>
    </div>
    <button class="button" type="submit">Save</button>
  </form>

<?php else: ?>
  <?php if ($tab === 'mail'): ?>
    <p class="<?= Config::get('mail.how', 'off') === 'off' ? 'hint' : '' ?>"><?= match (Config::get('mail.how', 'off')) {
        'mail' => 'Mails leave through the hosting\'s own mail, from ' . View::h(Config::get('mail.from')) . '.',
        'smtp' => 'Mails leave through ' . View::h(Config::get('mail.smtp.host')) . ', from ' . View::h(Config::get('mail.from')) . '.',
        default => 'E-mail is switched off. The account and its password are set in config.php on the server, not here.',
    } ?></p>
  <?php endif ?>
  <form method="post" class="form">
    <?= View::form('settings') ?>
    <?php foreach ($fields as $f):
        [$path, $label, $kind] = $f;
        $name = strtr($path, '.', '-');
        $value = SettingsForm::shown($path, $kind);
        $base = explode(':', $kind)[0];
        $help = $f[3] ?? '';
        if ($base === 'categories'): ?>
          <fieldset><legend><?= $label ?></legend><div class="checks">
            <?php foreach (Contract::list('categories') as $c): ?><label class="check"><input type="checkbox" name="<?= $name ?>[]" value="<?= $c ?>"<?= in_array($c, $value, true) ? ' checked' : '' ?>><span><?= Labels::category($c) ?></span></label><?php endforeach ?>
          </div></fieldset>
        <?php else:
          echo View::field($name, $label, $value, match ($base) {
              'yes' => ['type' => 'checkbox', 'help' => $help],
              'lines' => ['type' => 'area', 'rows' => 8, 'help' => $help],
              'emails', 'words' => ['type' => 'area', 'rows' => 4, 'help' => $help],
              'number' => ['type' => 'number', 'help' => $help, 'min' => explode(':', $kind)[1], 'max' => explode(':', $kind)[2]],
              default => ['help' => $help],
          });
        endif;
    endforeach ?>
    <button class="button" type="submit">Save</button>
  </form>
  <?php if ($tab === 'mail' && Config::get('mail.how', 'off') !== 'off'): ?>
    <form method="post"><?= View::form('mail-test') ?><button class="button quiet" type="submit">Send a test mail to <?= View::h($user['email']) ?></button></form>
  <?php endif ?>
<?php endif ?>
