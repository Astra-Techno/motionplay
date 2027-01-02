<?php
use Site\Desk\Search;
use Site\Seo\Release;
use Site\View;

$field = static fn(string $k, string $label, mixed $value, array $more = []): string => View::field($k, $label, $value, $more + ['wrong' => $wrong[$k] ?? '', 'autocapitalize' => 'none', 'spellcheck' => 'false', 'autocomplete' => 'off']);
?>
<div class="head"><h1>Search</h1></div>
<?= View::page('search-tabs', ['on' => 'search-engines', 'open' => $open, 'missing' => $missing]) ?>
<?php if ($missing) { return; } ?>
<form method="post" class="form" action="?p=search-engines">
  <?= View::form('search-engines-save') ?>
  <fieldset><legend>To prove that the website is yours</legend>
    <?= $field('google', 'Google Search Console', $draft['google'], ['maxlength' => 200, 'help' => 'Choose "HTML tag" there and copy the line here. Press "Verify" there only after you have published here.']) ?>
    <?= $field('bing', 'Bing Webmaster Tools', $draft['bing'], ['maxlength' => 200, 'help' => 'The same: choose "HTML Meta Tag" and copy the line.']) ?>
  </fieldset>
  <fieldset><legend>To count visitors</legend>
    <?= $field('ga4', 'Google Analytics', $draft['ga4'], ['maxlength' => 30, 'placeholder' => 'G-', 'help' => 'The measurement ID. Empty: nobody is counted and nobody is asked. With an ID each visitor is asked first.']) ?>
    <?= $field('gtm', 'Google Tag Manager', $draft['gtm'], ['maxlength' => 30, 'placeholder' => 'GTM-', 'help' => 'Only when somebody looks after a container there. It can start Analytics itself: then leave the field above empty.']) ?>
  </fieldset>
  <fieldset><legend>Robots</legend>
    <?= $field('training', 'Services that collect websites to train AI models', $draft['training'] ?: $build->is['training'], ['options' => Search::ROBOTS, 'help' => 'This is a request in robots.txt, and the large services say that they keep to it. Being found by search engines and in AI answers does not depend on it.']) ?>
    <?= $field('indexNow', 'Be able to tell search engines about changed pages (IndexNow)', $draft['indexNow'], ['type' => 'checkbox', 'help' => 'Bing, Yandex, Naver and Seznam listen to it, Google does not. Nothing is sent by itself: a button for it comes below.']) ?>
  </fieldset>
  <button class="button" type="submit">Save</button>
</form>
<?php if ($live['indexNow']): $n = count($changed); ?>
  <section>
    <h2>Tell the search engines</h2>
    <?php if (isset($told['words'])): ?><p class="<?= $told['ok'] ? 'said' : 'hint' ?>">Last time, <?= View::ago(gmdate('Y-m-d H:i:s', (int) $told['at'])) ?>: <?= View::h($told['words']) ?></p><?php endif ?>
    <?php if ($n === 0): ?>
      <p>No page has changed since the last time.</p>
    <?php else: ?>
      <details><summary><?= $n === 1 ? 'One page has' : "$n pages have" ?> changed since the last time</summary><ul class="plain-list"><?php foreach ($changed as $path): ?><li><?= View::h($path) ?></li><?php endforeach ?></ul></details>
      <form method="post" action="?p=search-engines"><?= View::form('search-tell') ?><button class="button" type="submit">Tell the search engines about <?= $n === 1 ? 'one changed page' : "$n changed pages" ?></button></form>
      <p class="small">The addresses go to api.indexnow.org, nothing else. At most once an hour.</p>
    <?php endif ?>
  </section>
<?php endif ?>
