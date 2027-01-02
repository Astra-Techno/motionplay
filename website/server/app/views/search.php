<?php
use Site\Seo\{Build, Values};
use Site\{Settings, View};

$with = ['open' => $open, 'missing' => $missing];
?>
<div class="head">
  <div><h1>Search</h1><p class="sub">How search engines and link cards show the website. What you change is saved first. It goes online when you publish it.</p></div>
</div>
<?= View::page('search-tabs', ['on' => 'search'] + $with) ?>
<?php if ($missing) { return; }
$bad = array_values(array_filter($review, static fn($r) => $r['bad']));
$better = array_values(array_filter($review, static fn($r) => !$r['bad']));
$again = $began && $stands !== 'right';
$tab = ['redirects' => 'search-redirects', 'engines' => 'search-engines'];
$where = static function (string $at) use ($build, $tab): string {
    if (isset($tab[$at])) {
        return '<a href="?p=' . $tab[$at] . '">' . ($at === 'redirects' ? 'Redirects' : 'Search engines') . '</a>';
    }
    $p = $build->page($at);
    return $p === null ? View::h($at) : '<a href="' . View::h(View::link('search-page', ['at' => $p['group']])) . '">' . View::h(Build::name($build->page($p['group']) ?? $p)) . '</a><span>' . View::h($at) . '</span>';
};
// Everything about one page stands in one line.
$lines = static function (array $list): array {
    $out = [];
    foreach ($list as $r) {
        $out[$r['at']][] = "{$r['what']}: {$r['words']}";
    }
    return $out;
};
$rows = static function (array $lines) use ($where): string {
    $out = '';
    foreach ($lines as $at => $words) {
        $out .= '<tr><td class="who">' . $where((string) $at) . '</td><td data-label="Found"><div>' . implode('<br>', array_map(View::h(...), $words)) . '</div></td></tr>';
    }
    return '<table class="list"><thead><tr><th>Page</th><th>Found</th></tr></thead><tbody>' . $out . '</tbody></table>';
};
[$bad, $better] = [$lines($bad), $lines($better)];
$found = count(array_filter($build->pages(), static fn($p, $path) => $p['open'] && empty($live['pages'][$path]['hidden']), ARRAY_FILTER_USE_BOTH));
$stated = ['google' => 'Google Search Console', 'bing' => 'Bing Webmaster Tools', 'ga4' => 'Google Analytics', 'gtm' => 'Google Tag Manager'];
$codes = array_keys(array_filter($stated, static fn($k) => $live[$k] !== '', ARRAY_FILTER_USE_KEY));
$shown = 12;
?>
<?php if ($shut !== null): ?><p class="problem"><?= View::h($shut) ?> You can save here, but not publish.</p><?php endif ?>

<section class="release" aria-labelledby="release">
  <h2 id="release">Saved and published</h2>
  <?php if ($again): ?>
    <p class="hint"><?= match ($stands) {
        'new' => 'The website was renewed by an upload, and what you published is not in the new pages. Publish again.',
        'half' => 'The last time was broken off in the middle. Publish again: that puts everything right.',
        default => 'The website does not say what is published here. Publish again.',
    } ?></p>
  <?php endif ?>
  <?php if ($open !== []): ?>
    <p><b><?= count($open) === 1 ? 'One change is' : count($open) . ' changes are' ?> saved and not online yet:</b></p>
    <ul class="plain-list"><?php foreach ($open as $w): ?><li><?= View::h($w) ?></li><?php endforeach ?></ul>
  <?php elseif (!$again): ?>
    <p><?= $began ? 'Everything that is saved is online.' : 'Nothing is changed here yet. The website shows its own words, as they were built.' ?></p>
  <?php endif ?>
  <?php if (($open !== [] || $again) && $shut === null): ?>
    <div class="line">
      <form method="post" action="?p=search"><?= View::form('search-publish') ?><button class="button" type="submit"><?= $open === [] ? 'Publish again' : 'Publish' ?></button></form>
      <?php if ($open !== []): ?><form method="post" action="?p=search"><?= View::form('search-discard') ?><button class="button quiet" type="submit">Throw these changes away</button></form><?php endif ?>
    </div>
  <?php endif ?>
  <?php if ($last !== null): ?><p class="small">Last published <?= View::ago($last['at']) ?> by <?= View::h($last['who']) ?>, version <?= (int) $last['n'] ?>. <a href="?p=search-history">History</a></p><?php endif ?>
</section>

<dl class="tiles">
  <div><dt>Pages that may be found</dt><dd><?= $found ?></dd><dd class="small">in English and Tamil</dd></div>
  <div><dt>In the site map</dt><dd<?= $map['there'] ? '' : ' class="none"' ?>><?= $map['there'] ? $map['pages'] : 'missing' ?></dd><dd class="small"><?= $map['last'] === null ? 'without a date' : 'last change ' . View::day($map['last']) ?></dd></div>
  <div><dt>Pages with words from here</dt><dd><?= count($live['pages']) ?></dd><dd class="small"><a href="?p=search-pages&amp;show=own">Show them</a></dd></div>
  <div><dt>Redirects</dt><dd><?= count($live['redirects']) ?></dd><dd class="small"><a href="?p=search-redirects">Show them</a></dd></div>
  <div><dt>Guides to read again</dt><dd><?= $old ?></dd><dd class="small"><a href="?p=search-guides">Guides and questions</a></dd></div>
</dl>

<div class="two">
  <section>
    <h2>Services</h2>
    <dl class="facts">
      <?php foreach ($stated as $k => $w): ?><div><dt><?= $w ?></dt><dd><?= $live[$k] === '' ? 'Not set' : 'Set' ?></dd></div><?php endforeach ?>
      <div><dt>Robots that train AI models</dt><dd><?= Site\Desk\Search::ROBOTS[$live['training'] ?: $build->is['training']] ?></dd></div>
      <div><dt>IndexNow</dt><dd><?= $live['indexNow'] ? 'On' : 'Off' ?></dd></div>
    </dl>
    <p><a href="?p=search-engines">Change them</a></p>
  </section>
  <section>
    <h2>Look for yourself</h2>
    <ul class="people">
      <?php foreach (['/sitemap.xml' => 'The site map', '/robots.txt' => 'What robots may read', '/' => 'The front page'] as $to => $w): ?><li><a href="<?= $to ?>" target="_blank" rel="noopener"><?= $w ?></a><em><?= $to ?></em></li><?php endforeach ?>
    </ul>
    <p class="small">Built <?= isset($build->is['made']) ? View::ago(strtr($build->is['made'], ['T' => ' ', 'Z' => ''])) : '' ?>. This area checks the website's own files. Whether Google has taken a page in stands only in the Search Console.</p>
  </section>
</div>

<section>
  <h2>To put right<?= $bad === [] ? '' : ': ' . (count($bad) === 1 ? '1 page' : count($bad) . ' pages') ?></h2>
  <?= $bad === [] ? '<p>Nothing wrong was found.</p>' : $rows(array_slice($bad, 0, 50, true)) ?>
  <?php if (count($bad) > 50): ?><p class="small">And <?= count($bad) - 50 ?> more.</p><?php endif ?>
</section>
<?php if ($better !== []): ?>
  <section>
    <h2>What could be better: <?= count($better) === 1 ? '1 page' : count($better) . ' pages' ?></h2>
    <?= $rows(array_slice($better, 0, $shown, true)) ?>
    <?php if (count($better) > $shown): ?><details><summary>Show the other <?= count($better) - $shown ?></summary><?= $rows(array_slice($better, $shown, null, true)) ?></details><?php endif ?>
  </section>
<?php endif ?>
