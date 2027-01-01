<?php
use Site\{Auth, View};
use Site\V1\{Cohorts, Grants};

$page = View::link('cohort', ['id' => $c['id'] ?? null]);
$names = Auth::may($user, 'customers');
$hidden = static fn(string $do): string => View::form($do) . '<input type="hidden" name="id" value="' . ($c['id'] ?? 0) . '">';
$states = ['now' => 'Counts now', 'later' => 'Begins later', 'over' => 'Over', 'back' => 'Taken back'];
?>
<p class="back"><a href="?p=cohorts"><?= View::icon('back') ?>Groups of customers</a></p>
<div class="head"><div><h1><?= View::h($c['name'] ?? 'New group') ?></h1><?php if ($c): ?><p class="sub"><?= $c['members'] === 1 ? '1 member' : "{$c['members']} members" ?></p><?php endif ?></div></div>

<form method="post" class="form" action="<?= View::h($page) ?>">
  <?= $hidden('cohort-save') ?>
  <?= View::field('name', 'Name', $c['name'] ?? '', ['required' => true, 'maxlength' => 60, 'help' => $c ? '' : 'For the team, for example Founding members.']) ?>
  <?php if (!$c): ?><?= View::field('code', 'Short name', '', ['required' => true, 'maxlength' => 40, 'help' => 'Small letters, digits and dashes, for example founding. It stays the same for good.']) ?><?php endif ?>
  <?= View::field('badge', 'Badge', $c['badge'] ?? '', ['maxlength' => 40, 'help' => 'Customers read it in their account, for example Founding Member. Empty: no badge. Do not promise anything with it.']) ?>
  <fieldset><legend>Who comes in by itself</legend>
    <p class="small">Everybody who opens an account and fits all that is filled in here. Empty: only by hand.</p>
    <div class="grid">
      <?= View::field('from', 'First day', $rule['from'] ?? '', ['type' => 'date']) ?>
      <?= View::field('to', 'Last day', $rule['to'] ?? '', ['type' => 'date']) ?>
      <?= View::field('campaign', 'Campaign', $rule['campaign'] ?? '', ['maxlength' => 40, 'help' => 'The word after campaign= in the link.']) ?>
    </div>
  </fieldset>
  <button class="button" type="submit"><?= $c ? 'Save' : 'Make the group' ?></button>
</form>

<?php if ($c): ?>
  <?php if ($waiting > 0): ?>
    <section>
      <p class="hint"><?= $waiting === 1 ? '1 customer fits' : "$waiting customers fit" ?> the rule and opened an account before, so they are not in the group.</p>
      <form method="post" action="<?= View::h($page) ?>"><?= $hidden('cohort-apply') ?><button class="button quiet" type="submit">Put them in</button></form>
    </section>
  <?php endif ?>

  <section>
    <h2>What the members are given</h2>
    <?php if ($grants === []): ?><p class="none">Nothing. They have the badge only.</p><?php else: ?>
      <table class="list">
        <thead><tr><th>What</th><th>Why</th><th>First day</th><th>Last day</th><th>State</th><th>By</th><th></th></tr></thead>
        <tbody>
          <?php foreach ($grants as $g): $state = Grants::state($g); ?>
            <tr<?= in_array($state, ['now', 'later'], true) ? '' : ' class="off"' ?>>
              <td class="who"><b><?= View::h(Grants::words($g)) ?></b><span><?= View::h($g['note']) ?></span></td>
              <td data-label="Why"><?= View::h(Grants::KINDS[$g['kind']] ?? $g['kind']) ?></td>
              <td data-label="First day"><?= View::h(Site\Settings::time($g['starts_at'], 'j M Y')) ?></td>
              <td data-label="Last day"><?= $g['ends_at'] === null ? 'Until you take it back' : View::day(Site\Desk\Games::lastDay($g['ends_at'] . ' UTC')) ?></td>
              <td data-label="State"><?= $states[$state] ?></td>
              <td data-label="By"><?= View::h($g['who'] ?? '') ?></td>
              <td><?php if (in_array($state, ['now', 'later'], true)): ?><form method="post" action="<?= View::h($page) ?>"><?= $hidden('cohort-grant-back') ?><input type="hidden" name="grant" value="<?= $g['id'] ?>"><button class="button quiet" type="submit">Take back</button></form><?php endif ?></td>
            </tr>
          <?php endforeach ?>
        </tbody>
      </table>
    <?php endif ?>
    <details<?= ($typed['do'] ?? '') === 'cohort-grant' ? ' open' : '' ?>>
      <summary>Give something</summary>
      <form method="post" class="grid narrow" action="<?= View::h($page) ?>">
        <?= $hidden('cohort-grant') ?>
        <?= View::field('what', 'What', 'all_games', ['options' => ['all_games' => 'All games'] + array_combine(array_map(static fn($k) => "game:$k", array_keys($games)), $games) + array_combine(array_map(static fn($k) => "feature:$k", array_keys(Grants::FEATURES)), Grants::FEATURES)]) ?>
        <?= View::field('kind', 'Why', 'founding', ['options' => Grants::KINDS]) ?>
        <?= View::field('starts', 'First day', '', ['type' => 'date', 'help' => 'Empty: at once.']) ?>
        <?= View::field('until', 'Last day', '', ['type' => 'date', 'help' => 'Empty: until you take it back. That is no promise for life, so do not write one.']) ?>
        <div class="wide"><?= View::field('note', 'Note for the team', '', ['maxlength' => 200]) ?></div>
        <button class="button" type="submit">Give</button>
      </form>
    </details>
    <p class="small">Every game is free at the moment, so a grant makes a difference only for games in early access and for the time when there may be subscriptions.</p>
  </section>

  <section>
    <h2>Members</h2>
    <?php if ($members === []): ?><p class="none">Nobody yet.</p><?php else: ?>
      <table class="list">
        <thead><tr><th>Customer</th><th>Account since</th><th>Came in</th><th></th></tr></thead>
        <tbody>
          <?php foreach ($members as $m): ?>
            <tr>
              <td class="who"><?= $names ? '<a href="' . View::h(View::link('customer', ['id' => $m['id']])) . '">' . View::h($m['name'] !== '' ? $m['name'] : $m['email']) . '</a>' : '<b>' . View::h($m['public_id']) . '</b>' ?><?= $names && $m['name'] !== '' ? '<span>' . View::h($m['email']) . '</span>' : '' ?></td>
              <td data-label="Account since"><?= View::ago($m['since']) ?></td>
              <td data-label="Came in"><?= $m['source'] === 'rule' ? 'By the rule' : 'By hand' ?></td>
              <td><form method="post" action="<?= View::h($page) ?>"><?= $hidden('cohort-remove') ?><input type="hidden" name="customer" value="<?= View::h($m['public_id']) ?>"><button class="button quiet" type="submit">Take out</button></form></td>
            </tr>
          <?php endforeach ?>
        </tbody>
      </table>
      <?= View::pages('cohort', ['id' => $c['id']], $n, $c['members'], $size) ?>
    <?php endif ?>
    <form method="post" class="grid narrow" action="<?= View::h($page) ?>">
      <?= $hidden('cohort-add') ?>
      <?= View::field('who', 'Add a customer by hand', '', ['required' => true, 'maxlength' => 160, 'autocomplete' => 'off', 'placeholder' => 'E-mail or customer number']) ?>
      <button class="button quiet" type="submit">Add</button>
    </form>
  </section>
<?php endif ?>
