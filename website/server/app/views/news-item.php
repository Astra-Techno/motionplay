<?php
use Site\{Settings, V1, View};
use Site\Desk\News;

// After "Look at it first": what was typed and would be kept. Otherwise what is kept.
$look = $made !== null ? json_decode($made, true) : $item;
$checks = static function (string $name, string $legend, array $of, string $none) use ($now): string {
    // One that is not there any more stays visible, so that taking it out is somebody's decision.
    foreach ($now[$name] as $gone) {
        $of += [$gone => "$gone (not there any more)"];
    }
    $out = "<fieldset><legend>$legend</legend><p class=\"small\">$none</p><div class=\"checks\">";
    foreach ($of as $k => $w) {
        $out .= "<label class=\"check\"><input type=\"checkbox\" name=\"{$name}[]\" value=\"" . View::h($k) . '"' . (in_array((string) $k, $now[$name], true) ? ' checked' : '') . '><span>' . View::h($w) . '</span></label>';
    }
    return "$out</div></fieldset>";
};
?>
<p class="back"><a href="?p=news"><?= View::icon('back') ?>Announcements</a></p>
<div class="head"><div><h1><?= $item === null ? 'Write an announcement' : 'Announcement' ?></h1><?php if ($item !== null): ?><p class="sub"><?= View::h(News::state($item)) ?></p><?php endif ?></div></div>

<?php if ($look !== null): ?>
  <section>
    <h2><?= $made !== null ? 'This is how it will look. It is not saved yet.' : 'How it looks' ?></h2>
    <div class="two">
      <?php foreach (['en' => 'English', 'ta' => 'Tamil'] as $lang => $words): $s = V1\News::shown($look + ['public_id' => ''], $lang); ?>
        <article class="look<?= $s['critical'] ? ' critical' : '' ?>" lang="<?= $lang === 'ta' && $look['title_ta'] !== '' ? 'ta' : 'en' ?>">
          <p class="small" lang="en"><?= $words ?><?= $lang === 'ta' && $look['title_ta'] === '' ? ': not written, the English is shown' : '' ?></p>
          <h3><?= View::h($s['title']) ?></h3><p><?= nl2br(View::h($s['words']), false) ?></p>
        </article>
      <?php endforeach ?>
    </div>
    <p class="small">For: <?= View::h(News::whom($look)) ?>. From <?= Settings::time($look['starts_at']) ?><?= $look['ends_at'] === null ? '' : ' until ' . Settings::time($look['ends_at']) ?>.</p>
  </section>
<?php endif ?>

<form method="post" class="form" action="?p=news-item<?= $item === null ? '' : '&amp;id=' . $item['id'] ?>">
  <input type="hidden" name="t" value="<?= View::h(Site\Admin::formToken()) ?>"><input type="hidden" name="id" value="<?= $item['id'] ?? '' ?>">
  <?= View::field('kind', 'Kind', $now['kind'], ['options' => V1\News::KINDS, 'help' => 'A promotion goes to nobody who said no to offers. What is about plans shows to nobody while plans are switched off.']) ?>
  <?= View::field('title_en', 'Title in English', $now['title_en'], ['maxlength' => 80, 'required' => true]) ?>
  <?= View::field('words_en', 'Text in English', $now['words_en'], ['type' => 'area', 'rows' => 4, 'maxlength' => 400, 'required' => true]) ?>
  <?= View::field('title_ta', 'Title in Tamil', $now['title_ta'], ['maxlength' => 160, 'lang' => 'ta', 'help' => 'Without Tamil, Tamil players see the English.']) ?>
  <?= View::field('words_ta', 'Text in Tamil', $now['words_ta'], ['type' => 'area', 'rows' => 4, 'maxlength' => 800, 'lang' => 'ta']) ?>
  <fieldset><legend>When</legend>
    <div class="grid">
      <?= View::field('from_day', 'From', $now['from_day'], ['type' => 'date']), View::field('from_time', 'At', $now['from_time'], ['type' => 'time']),
          View::field('to_day', 'Until', $now['to_day'], ['type' => 'date', 'help' => 'Empty: until you switch it off.']), View::field('to_time', 'At', $now['to_time'], ['type' => 'time']) ?>
    </div>
    <p class="small">Your own time: <?= View::h(Settings::zone()->getName()) ?></p>
  </fieldset>
  <fieldset><legend>Versions of the app</legend>
    <p class="small">Empty: all. A browser has no version and counts as the newest.</p>
    <div class="grid"><?= View::field('version_from', 'This one and newer', $now['version_from'], ['placeholder' => '1.2']), View::field('version_to', 'This one and older', $now['version_to'], ['placeholder' => '1.4']) ?></div>
  </fieldset>
  <?= $checks('devices', 'Devices', $devices, 'None ticked: all.') ?>
  <?= $checks('langs', 'Language of the app', ['en' => 'English', 'ta' => 'Tamil'], 'None ticked: both.') ?>
  <?php if ($cohorts !== [] || $now['cohorts'] !== []): ?><?= $checks('cohorts', 'Groups of customers', $cohorts, 'None ticked: everybody, guests too.') ?><?php endif ?>
  <?= $checks('plans', 'Plans', $plans, 'None ticked: everybody, guests too.') ?>
  <?= View::field('critical', 'Critical: comes first and stands out', !empty($now['critical']), ['type' => 'checkbox']) ?>
  <?= View::field('enabled', 'Switched on', !empty($now['enabled']), ['type' => 'checkbox', 'help' => 'Players get it from the day above.']) ?>
  <p class="line"><button class="button" type="submit" name="do" value="news-save">Save</button><button class="button quiet" type="submit" name="do" value="news-look">Look at it first</button></p>
</form>
