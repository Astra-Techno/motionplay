<?php
use Site\V1\Plans;
use Site\View;
?>
<div class="head"><h1>Plans</h1></div>
<?= View::page('games-tabs', ['on' => 'plans']) ?>
<p>There is one plan, and every account has it: <b>Free</b>. It costs nothing, asks for no card and never ends by itself.</p>
<div class="two">
  <section>
    <h2>The free plan</h2>
    <dl class="facts">
      <div><dt>Price</dt><dd>0</dd></div>
      <div><dt>Customers</dt><dd><?= $having ?></dd></div>
      <div><dt>Games in it</dt><dd><?= $games === [] ? 'None' : View::h(implode(', ', $games)) ?></dd></div>
    </dl>
    <p class="small">Which games are in it only matters once there are subscriptions. Until then every game that is on is free.</p>
    <?php if ($without > 0): ?>
      <p class="hint"><?= $without === 1 ? '1 customer has' : "$without customers have" ?> no plan written down. They are treated as having the free one.</p>
      <form method="post"><?= View::form('plan-missing') ?><button class="button quiet" type="submit">Give them the free plan</button></form>
    <?php endif ?>
    <h2>Limits</h2>
    <form method="post" class="grid">
      <?= View::form('plan-limits') ?>
      <?php foreach (Plans::COUNTED as $k): ?><?= View::field($k, Plans::LIMITS[$k], $limits[$k], ['type' => 'number', 'min' => 0, 'max' => 1000]) ?><?php endforeach ?>
      <button class="button" type="submit">Save</button>
    </form>
    <p class="small">0 means no limit. Nobody loses what they have already: a limit only stops new ones.</p>
  </section>
  <section>
    <h2>Prepared for later</h2>
    <p>The program knows these kinds of plans, so that they can come one day without a rebuild. None of them exists or can be switched on here: there is no billing behind them, and no player is told about them.</p>
    <ul class="people"><?php foreach (array_slice(Plans::KINDS, 1) as $w): ?><li><span><?= $w ?></span><em>Not offered</em></li><?php endforeach ?></ul>
    <p class="small">The steps before a paid plan are in docs/account-growth-platform/SUBSCRIPTION_MIGRATION_PLAN.md. Nobody is ever moved to one without saying yes.</p>
  </section>
</div>
