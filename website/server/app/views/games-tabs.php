<?php use Site\Desk\Games; ?>
<nav class="tabs" aria-label="Games">
  <?php foreach (Games::TABS as $to => $words): ?><a href="?p=<?= $to ?>"<?= $to === $on ? ' aria-current="true"' : '' ?>><?= $words ?></a><?php endforeach ?>
</nav>
