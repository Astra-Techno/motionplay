<?php
use Site\Seo\Build;
use Site\View;

$field = static fn(string $k, string $label, array $more = []): string => View::field($k, $label, '', $more + ['wrong' => $wrong[$k] ?? '']);
?>
<div class="head"><h1>Search</h1></div>
<?= View::page('search-tabs', ['on' => 'search-redirects', 'open' => $open, 'missing' => $missing]) ?>
<?php if ($missing) { return; } ?>
<p>When an address has changed or was printed wrong, a redirect brings visitors and search engines to the right page. It works only for addresses at which nothing lies.</p>
<?php if ($draft['redirects'] === []): ?><p class="none">There is no redirect yet.</p><?php else: ?>
  <table class="list">
    <thead><tr><th>From</th><th>To</th><th>Kind</th><th>Note</th><th></th></tr></thead>
    <tbody>
      <?php foreach ($draft['redirects'] as $r): ?>
        <tr>
          <td class="who"><b><?= View::h($r['from']) ?></b><?= in_array($r, $live['redirects'], true) ? '' : ' <em class="tag">Not published</em>' ?></td>
          <td data-label="To"><a href="<?= View::h($r['to']) ?>" target="_blank" rel="noopener"><?= View::h($r['to']) ?></a></td>
          <td data-label="Kind"><?= (int) $r['kind'] === 301 ? 'For good (301)' : 'For a while (302)' ?></td>
          <td data-label="Note"><?= View::h($r['note'] ?? '') ?></td>
          <td><form method="post" action="?p=search-redirects"><?= View::form('search-redirect-remove') ?><input type="hidden" name="from" value="<?= View::h($r['from']) ?>"><button class="button quiet" type="submit">Take away<span class="hide"> <?= View::h($r['from']) ?></span></button></form></td>
        </tr>
      <?php endforeach ?>
    </tbody>
  </table>
<?php endif ?>
<section>
  <h2>A new redirect</h2>
  <form method="post" class="form" action="?p=search-redirects">
    <?= View::form('search-redirect-add') ?>
    <?= $field('from', 'Old address', ['required' => true, 'maxlength' => 200, 'placeholder' => '/old-page/', 'autocapitalize' => 'none', 'spellcheck' => 'false', 'help' => 'Small letters, digits and hyphens. A whole address of this website works as well.']) ?>
    <?= $field('to', 'Leads to', ['required' => true, 'maxlength' => 200, 'list' => 'all-pages', 'autocomplete' => 'off', 'autocapitalize' => 'none', 'spellcheck' => 'false', 'help' => 'A page of this website. Type a word of its name and choose.']) ?>
    <datalist id="all-pages"><?php foreach ($build->pages() as $path => $p): ?><option value="<?= View::h($path) ?>"><?= View::h(Build::name($p)) ?></option><?php endforeach ?></datalist>
    <?= $field('kind', 'Kind', ['options' => ['301' => 'For good (301)', '302' => 'For a while (302)'], 'help' => 'For good: search engines carry over what the old address had earned, and browsers remember it.']) ?>
    <?= $field('note', 'Note for the team', ['maxlength' => 120]) ?>
    <button class="button" type="submit">Save</button>
  </form>
</section>
