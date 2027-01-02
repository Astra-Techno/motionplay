<?php
use Site\Desk\Search;
use Site\Seo\{Rules, Values};
use Site\View;
?>
<?php if ($missing): ?><div class="head"><h1>Search</h1></div><?= View::page('search-tabs', ['on' => 'search-pages', 'open' => $open, 'missing' => $missing]) ?><?php return; endif ?>
<p class="back"><a href="?p=search-pages"><?= View::icon('back') ?>Pages</a></p>
<div class="head">
  <div><h1><?= View::h($name) ?></h1><p class="sub">What search results and link cards say about this page. The words on the page itself are changed in the code<?= $source === null ? '' : ', in <code>' . View::h($source) . '</code>' ?>.</p></div>
</div>
<?= View::page('search-tabs', ['on' => 'search-pages', 'open' => $open, 'missing' => $missing]) ?>

<form method="post" action="<?= View::h(View::link('search-page', ['at' => $group])) ?>">
  <?= View::form('search-page-save') ?><input type="hidden" name="at" value="<?= View::h($group) ?>"><input type="hidden" name="stamp" value="<?= $stamp ?>">
  <div class="two">
    <?php foreach ($langs as $lang => $l):
        $p = $l['page'];
        $own = ['title' => $p['title'], 'about' => $p['about']];
        $now = ['title' => $l['is']['title'] !== '' ? $l['is']['title'] : $own['title'], 'about' => $l['is']['about'] !== '' ? $l['is']['about'] : $own['about']];
        $picture = $build->picture($l['is']['image'] !== '' ? $l['is']['image'] : $p['image']) ?? $build->picture($p['image']);
        $hint = static fn(string $k): string => $l['is'][$k] === '' || isset($wrong["$lang-$k"]) ? '' : (string) Rules::hint($k, $now[$k], $lang);
        $steps = array_filter(explode('/', $l['path'])); ?>
      <fieldset data-look lang="en"><legend><?= Values::LANGS[$lang] ?></legend>
        <p class="small"><a href="<?= View::h($l['path']) ?>" target="_blank" rel="noopener"><?= View::h($l['path']) ?></a></p>
        <?php foreach (['title' => 'Title', 'about' => 'Description'] as $k => $w): [$least, $from, $to, $most] = Rules::LENGTH[$k]; ?>
          <div class="counted">
            <?= View::field("$lang-$k", $w, $now[$k], ['lang' => $lang, 'data-own' => $own[$k], 'data-range' => "$from $to $least $most", 'wrong' => $wrong["$lang-$k"] ?? '', 'help' => 'Empty: the website\'s own words.'] + ($k === 'about' ? ['type' => 'area', 'rows' => 4] : [])) ?>
            <output for="f-<?= "$lang-$k" ?>"><?= View::h(Search::counted($k, $now[$k])) ?></output>
            <?php if ($hint($k) !== ''): ?><p class="small warn"><?= View::h($hint($k)) ?></p><?php endif ?>
            <?php if ($l['is'][$k] !== '' && $l['is'][$k] !== $own[$k]): ?><details><summary>The website's own words</summary><p class="small" lang="<?= $lang ?>"><?= View::h($own[$k]) ?></p></details><?php endif ?>
          </div>
        <?php endforeach ?>
        <?= View::field("$lang-image", 'Picture for link cards', $l['is']['image'], ['options' => ['' => 'The page\'s own'] + $l['pictures'], 'wrong' => $wrong["$lang-image"] ?? '', 'help' => 'Only pictures that the website was built with.']) ?>
        <?php if ($group === '/'): ?>
          <input type="hidden" name="<?= $lang ?>-found" value="1"><p class="small">The front page is always found.</p>
        <?php else: ?>
          <?= View::field("$lang-found", 'May be found by search engines', $l['is']['found'], ['type' => 'checkbox', 'wrong' => $wrong["$lang-found"] ?? '', 'help' => 'Off: the page stays on the website and in its menus, and leaves search results and the site map within days or weeks.']) ?>
        <?php endif ?>
        <div class="looks" aria-hidden="true">
          <p class="small">In a search result</p>
          <div class="result">
            <p class="from"><?= View::h($build->host() . ($steps === [] ? '' : ' › ' . implode(' › ', $steps))) ?></p>
            <p class="name" lang="<?= $lang ?>" data-echo="<?= $lang ?>-title"><?= View::h($now['title']) ?></p>
            <p lang="<?= $lang ?>" data-echo="<?= $lang ?>-about"><?= View::h($now['about']) ?></p>
          </div>
          <p class="small">As a link card in a chat</p>
          <div class="card">
            <img src="<?= View::h($picture) ?>" width="1200" height="630" alt="" loading="lazy" data-pictures="<?= View::h(json_encode(['' => $build->picture($p['image'])] + array_intersect_key($build->is['pictures'], $l['pictures']), JSON_UNESCAPED_SLASHES)) ?>" data-of="<?= $lang ?>-image">
            <div><p class="name" lang="<?= $lang ?>" data-echo="<?= $lang ?>-title"><?= View::h($now['title']) ?></p><p lang="<?= $lang ?>" data-echo="<?= $lang ?>-about"><?= View::h($now['about']) ?></p><p class="from"><?= View::h($build->host()) ?></p></div>
          </div>
        </div>
      </fieldset>
    <?php endforeach ?>
  </div>
  <button class="button" type="submit">Save</button>
  <p class="small">Saving changes nothing on the website yet. Publish it on the first page of this area.</p>
</form>
