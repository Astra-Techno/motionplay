<?php
/** Above each page of this area: its tabs, and that something is saved and not online yet. */
use Site\Desk\Search;
use Site\View;

$n = count($open);
?>
<nav class="tabs" aria-label="Search"><?php foreach (Search::TABS as $p => $w): ?><a href="?p=<?= $p ?>"<?= $p === $on ? ' aria-current="true"' : '' ?>><?= $w ?></a><?php endforeach ?></nav>
<?php if ($missing): ?>
  <p class="problem">The list of the website's pages (<code>seo-pages.json</code>) is missing in the private folder on the hosting. It comes with every upload of the website. Until then nothing can be changed here; the website itself is not affected.</p>
<?php elseif ($n > 0 && $on !== 'search'): ?>
  <p class="hint"><?= $n === 1 ? 'One change is' : "$n changes are" ?> saved and not online yet. <a href="?p=search">Look and publish</a></p>
<?php endif ?>
