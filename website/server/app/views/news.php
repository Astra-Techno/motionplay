<?php
use Site\{Settings, V1, View};
use Site\Desk\News;
?>
<div class="head"><h1>Announcements</h1><a class="button" href="?p=news-item">Write one</a></div>
<p>They show inside the app and on the account page, five at most at the same time. No e-mail is sent.</p>
<?php if ($list === []): ?><p class="none big">Nothing has been written yet.</p><?php else: ?>
  <table class="list">
    <thead><tr><th>Title</th><th>Kind</th><th>For</th><th>From</th><th>Until</th><th>Now</th><th></th></tr></thead>
    <tbody>
      <?php foreach ($list as $r): ?>
        <tr<?= $r['enabled'] ? '' : ' class="off"' ?>>
          <td class="who"><a href="?p=news-item&amp;id=<?= $r['id'] ?>"><?= View::h($r['title_en']) ?></a><?= $r['critical'] ? '<em class="tag">Critical</em>' : '' ?><?= $r['title_ta'] === '' ? '<span>English only</span>' : '<span lang="ta">' . View::h($r['title_ta']) . '</span>' ?></td>
          <td data-label="Kind"><?= View::h(V1\News::KINDS[$r['kind']] ?? $r['kind']) ?></td>
          <td data-label="For"><?= View::h(News::whom($r)) ?></td>
          <td data-label="From"><?= Settings::time($r['starts_at']) ?></td>
          <td data-label="Until"><?= $r['ends_at'] === null ? 'switched off' : Settings::time($r['ends_at']) ?></td>
          <td data-label="Now"><?= News::state($r) ?></td>
          <td><form method="post"><?= View::form('news-on') ?><input type="hidden" name="id" value="<?= $r['id'] ?>"><input type="hidden" name="on" value="<?= $r['enabled'] ? '0' : '1' ?>"><button class="button quiet" type="submit"><?= $r['enabled'] ? 'Switch off' : 'Switch on' ?></button></form></td>
        </tr>
      <?php endforeach ?>
    </tbody>
  </table>
  <?= View::pages('news', [], $n, $total, 50) ?>
<?php endif ?>
