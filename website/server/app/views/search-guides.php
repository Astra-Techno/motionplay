<?php
use Site\Desk\Search;
use Site\Seo\{Review, Values};
use Site\View;
?>
<div class="head"><h1>Search</h1></div>
<?= View::page('search-tabs', ['on' => 'search-guides', 'open' => $open, 'missing' => $missing]) ?>
<?php if ($missing) { return; } ?>
<p>The guides and answers themselves are changed in the code, so that both languages, the links and the checks stay together. Here you see what there is and what should be read again. Titles and descriptions can be changed here: press a name.</p>
<section>
  <h2>Guides: <?= count($guides) ?></h2>
  <table class="list">
    <thead><tr><th>Guide</th><th>Read through</th><th class="n">Words</th><th>Where the words are</th></tr></thead>
    <tbody>
      <?php foreach ($guides as $g): ?>
        <tr>
          <td class="who"><a href="<?= View::h(View::link('search-page', ['at' => $g['group']])) ?>"><?= View::h($g['name']) ?></a></td>
          <td data-label="Read"><div><?= View::day($g['reviewed']) ?><?php if ($g['days'] > Review::OLD_DAYS): ?><br><b class="late"><?= $g['days'] ?> days ago: read it again</b><?php endif ?></div></td>
          <td data-label="Words" class="n"><div><?= implode('<br>', array_map(static fn($l, $n) => View::h((Values::LANGS[$l] ?? $l) . " $n"), array_keys($g['words']), $g['words'])) ?></div></td>
          <td data-label="Where"><code><?= View::h($g['source']) ?></code></td>
        </tr>
      <?php endforeach ?>
    </tbody>
  </table>
  <p class="small">After <?= Review::OLD_DAYS ?> days a guide is marked here. Whoever has compared it with the app and its sources writes the new day into <code>website/src/guides.ts</code>.</p>
</section>
<section>
  <h2>Questions and answers</h2>
  <p>Search engines and AI answers read these. Each stands on its page word for word.</p>
  <?php foreach ($asked as $a): ?>
    <details>
      <summary><?= View::h($a['name']) ?> (<?= count($a['questions']) ?>)</summary>
      <?php if ($a['source'] !== null && $a['kind'] === 'faq'): ?><p class="small">The words are in <code><?= View::h($a['source']) ?></code>.</p><?php endif ?>
      <ul class="plain-list"><?php foreach ($a['questions'] as $w): ?><li><?= View::h($w) ?></li><?php endforeach ?></ul>
    </details>
  <?php endforeach ?>
</section>
