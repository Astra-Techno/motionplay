<?php
use Site\{Auth, Labels, Settings, View};
use Site\Desk\{Figures, Games, Players};
use Site\V1\{CustomerBook, Grants, Plans};

$h = View::h(...);
$c = $customer;
$id = $c['number'];
$may = Auth::may($user, 'customers-change');
$page = $h(View::link('customer', ['id' => $id]));
$paused = $c['status'] !== 'active';
$time = static fn(?string $at): string => $at === null ? '' : Settings::time($at);
$said = static fn(?bool $v, ?string $at): string => $v === null ? 'Not asked yet' : ($v ? 'Yes' : 'No') . ($at === null ? '' : ', since ' . Settings::time($at, 'j M Y'));
/** A field that holds what was typed only in the form that was sent, and not in the seven others. */
$field = static function (string $do, string $name, string $label, string $value = '', array $more = [], string $of = ''): string {
    $typed = View::$typed;
    if (($typed['do'] ?? '') !== $do || ($of !== '' && ($typed['device'] ?? $typed['grant'] ?? '') !== $of)) {
        View::$typed = [];
    }
    $out = View::field($name, $label, $value, $more + ['key' => "-$do$of"]);
    View::$typed = $typed;
    return $out;
};
$reason = static fn(string $do, string $help = '', string $of = ''): string => $field($do, 'why', 'Why', '', ['required' => true, 'maxlength' => 200, 'autocomplete' => 'off', 'help' => $help], $of);
$form = static fn(string $do): string => View::form($do) . '<input type="hidden" name="id" value="' . $id . '">';
$open = static fn(string $do): string => (View::$typed['do'] ?? '') === $do ? ' open' : '';
$states = ['now' => 'Counts now', 'later' => 'Begins later', 'over' => 'Over', 'back' => 'Taken back'];
$facts = array_filter([
    'E-mail' => $c['email'],
    'Name' => $c['name'],
    'Language' => ['ta' => 'Tamil', 'en' => 'English'][$c['lang']] ?? $c['lang'],
    'Country' => Labels::country($c['country']),
    'Account since' => $time($c['createdAt']),
    'Last signed in' => $c['lastLoginAt'] === null ? 'Not yet' : $time($c['lastLoginAt']),
    'Last seen' => $c['lastSeenAt'] === null ? 'Not yet' : $time($c['lastSeenAt']),
    'Came by the campaign' => $c['campaign'],
    'Players in the account' => (string) $players,
    'Agreed to usage figures' => $said($c['analytics'], $c['analyticsAt']),
    'Wants news by e-mail' => $said($c['marketing'], $c['marketingAt']),
    'Terms' => $c['terms'],
], static fn(string $v): bool => $v !== '');
$gifts = array_filter(Grants::KINDS, static fn(string $k): bool => in_array($k, CustomerBook::GIFTS, true), ARRAY_FILTER_USE_KEY);
?>
<p class="back"><a href="?p=customers"><?= View::icon('back') ?>Customers</a></p>
<div class="head">
  <div>
    <h1><?= $h($c['name'] !== '' ? $c['name'] : $c['email']) ?></h1>
    <p class="sub"><code><?= $h($c['id']) ?></code><?php foreach ($badges as $b): ?> <em class="tag"><?= $h($b) ?></em><?php endforeach ?></p>
  </div>
  <span class="stage stage-<?= $paused ? 'lost' : 'won' ?>"><?= $h(CustomerBook::STATUS[$c['status']] ?? $c['status']) ?></span>
</div>
<?php if ($paused): ?><p class="hint">Paused: <?= $c['statusWhy'] === '' ? 'no reason was written down' : $h($c['statusWhy']) ?>. They cannot sign in. Playing as a guest is still possible, as long as guests may play.</p><?php endif ?>

<aside class="deeds" aria-label="What you can do">
  <?php if (!$may): ?><p class="small">Your role may look at this page, but change nothing here.</p><?php else: ?>
    <p class="small">A reason stays in the activity log for 24 months, also when the account is gone. Write no names or addresses in it.</p>
    <?php if ($paused): ?>
      <form method="post" action="<?= $page ?>"><?= $form('customer-open') ?><?= $reason('customer-open') ?><button class="button" type="submit">Open the account again</button></form>
    <?php else: ?>
      <details<?= $open('customer-pause') ?>><summary>Pause the account</summary>
        <form method="post" action="<?= $page ?>"><?= $form('customer-pause') ?><p>They are signed out everywhere at once and cannot sign in until it is opened again. Nothing is deleted. They get a mail, without the reason.</p><?= $reason('customer-pause') ?><button class="button" type="submit">Pause</button></form>
      </details>
    <?php endif ?>
    <details<?= $open('customer-sign-out') ?>><summary>Sign out everywhere</summary>
      <form method="post" action="<?= $page ?>"><?= $form('customer-sign-out') ?><p>For somebody who lost a device. They can sign in again.</p><?= $reason('customer-sign-out') ?><button class="button quiet" type="submit">Sign out on all devices</button></form>
    </details>
    <details<?= $open('customer-export') ?>><summary>Export their data</summary>
      <form method="post" action="<?= $page ?>"><?= $form('customer-export') ?><p>One file with all that is kept about them, also the names of their players. It is for the customer: send it only to the e-mail address of this account.</p><?= $reason('customer-export', 'For example: asked for it by e-mail.') ?><button class="button quiet" type="submit"><?= View::icon('download') ?>Make the file</button></form>
    </details>
    <details<?= $open('customer-delete') ?>><summary>Delete for good</summary>
      <form method="post" action="<?= $page ?>"><?= $form('customer-delete') ?><p>The account goes with its players, progress, rounds, devices and mails. It cannot be brought back. They get a last mail.</p>
        <?= $reason('customer-delete') ?>
        <?= $field('customer-delete', 'email', "Type {$c['email']}", '', ['autocomplete' => 'off', 'required' => true, 'maxlength' => 160]) ?>
        <button class="button danger" type="submit">Delete</button></form>
    </details>
  <?php endif ?>
</aside>

<div class="tell">
  <section>
    <h2>Account</h2>
    <dl class="facts"><?php foreach ($facts as $k => $v): ?><div><dt><?= $k ?></dt><dd><?= $h($v) ?></dd></div><?php endforeach ?></dl>
    <p class="small">Of the players only the number is shown. Their names and ages belong to the family.</p>
  </section>

  <section>
    <h2>Ways to sign in</h2>
    <ul class="people"><?php foreach ($providers as $w): ?><li><span><b><?= $h(CustomerBook::PROVIDERS[$w['provider']] ?? $w['provider']) ?></b> <?= $h($w['email']) ?></span><em>last used <?= View::ago($w['lastUsedAt']) ?></em></li><?php endforeach ?></ul>
    <?php if ($providers === []): ?><p class="none">None.</p><?php endif ?>
  </section>

  <section>
    <h2>Devices</h2>
    <?php if ($devices === []): ?><p class="none">None yet.</p><?php else: ?>
      <table class="list">
        <thead><tr><th>Device</th><th>App</th><th>First seen</th><th>Last seen</th><th>Now</th><th></th></tr></thead>
        <tbody>
          <?php foreach ($devices as $d): ?>
            <tr<?= $d['removedAt'] === null ? '' : ' class="off"' ?>>
              <td class="who"><b><?= $h(Players::device($d, $kinds)) ?></b><span><?= $h(implode(', ', array_filter([$kinds[$d['kind']] ?? $d['kind'], $d['os']]))) ?></span></td>
              <td data-label="App"><?= $d['version'] === '' ? 'No version' : $h($d['version']) ?></td>
              <td data-label="First seen"><?= View::ago($d['firstSeenAt']) ?></td>
              <td data-label="Last seen"><?= View::ago($d['lastSeenAt']) ?></td>
              <td data-label="Now"><?= $d['removedAt'] !== null ? 'Removed' : ($d['signedIn'] ? 'Signed in' : 'Signed out') ?></td>
              <td><?php if ($may && $d['removedAt'] === null): ?>
                <details<?= (View::$typed['device'] ?? '') === $d['id'] ? ' open' : '' ?>><summary>Remove</summary>
                  <form method="post" action="<?= $page ?>"><?= $form('customer-device') ?><input type="hidden" name="device" value="<?= $h($d['id']) ?>"><?= $reason('customer-device', '', $d['id']) ?><button class="button quiet" type="submit">Sign out and remove</button></form>
                </details>
              <?php endif ?></td>
            </tr>
          <?php endforeach ?>
        </tbody>
      </table>
      <p class="small">A device that was removed can come back with a new sign-in.</p>
    <?php endif ?>
  </section>

  <section>
    <h2>How they play</h2>
    <?php if ($play['agreed'] !== 'yes'): ?>
      <p class="none"><?= ['no' => 'They said no to usage figures, so nothing is shown here.', 'never' => 'They were not asked about usage figures yet, and that is no yes. So nothing is shown here.', 'off' => 'Usage figures are switched off for every app, so nothing is shown here.'][$play['agreed']] ?></p>
    <?php elseif ($play['games'] === []): ?>
      <p class="none">They agreed to usage figures. No rounds have come in yet.</p>
    <?php else: ?>
      <p>They agreed to usage figures. <?= $play['rounds'] === 1 ? '1 round' : number_format($play['rounds']) . ' rounds' ?>, <?= number_format($play['completed']) ?> of them played to the end, <?= Figures::length($play['seconds']) ?> in all, the last one <?= View::ago($play['lastAt']) ?>.</p>
      <table class="list">
        <thead><tr><th>Game</th><th class="n">Rounds</th><th class="n">To the end</th><th class="n">Time</th><th>Last</th></tr></thead>
        <tbody><?php foreach ($play['games'] as $g): ?><tr><td class="who"><b><?= $h($g['name']) ?></b></td><td data-label="Rounds" class="n"><?= number_format($g['rounds']) ?></td><td data-label="To the end" class="n"><?= number_format($g['completed']) ?></td><td data-label="Time" class="n"><?= Figures::length($g['seconds']) ?></td><td data-label="Last"><?= View::ago($g['lastAt']) ?></td></tr><?php endforeach ?></tbody>
      </table>
      <p class="small">From the rounds that their devices sent, the whole account together. Rounds of players who are marked as under 18 are left out. After such a player is deleted, their rounds cannot be told apart any more.</p>
    <?php endif ?>
  </section>

  <section>
    <h2>Plan and groups</h2>
    <dl class="facts">
      <div><dt>Plan</dt><dd><?= $h($plan['name']) ?><?= $plan['source'] === '' ? ' (none written down, so the free one counts)' : '' ?></dd></div>
      <?php if ($plan['endsAt'] !== null): ?><div><dt>Until</dt><dd><?= View::day(Games::lastDay($plan['endsAt'])) ?></dd></div><?php endif ?>
      <?php foreach (Plans::COUNTED as $k): ?><div><dt><?= Plans::LIMITS[$k] ?></dt><dd><?= $plan['limits'][$k] === 0 ? 'No limit' : 'At most ' . $plan['limits'][$k] ?></dd></div><?php endforeach ?>
      <div><dt>Groups</dt><dd><?php if ($groups === []): ?>None<?php endif ?><?php foreach ($groups as $i => $g): ?><?= $i ? ', ' : '' ?><a href="<?= $h(View::link('cohort', ['id' => $g['number']])) ?>"><?= $h($g['name']) ?></a><?php endforeach ?></dd></div>
    </dl>
  </section>

  <section>
    <h2>What they were given</h2>
    <?php if ($grants === []): ?><p class="none">Nothing yet.</p><?php else: ?>
      <table class="list">
        <thead><tr><th>What</th><th>As</th><th>First day</th><th>Last day</th><th>State</th><th>By</th><th></th></tr></thead>
        <tbody>
          <?php foreach ($grants as $g): $on = in_array($g['state'], ['now', 'later'], true); ?>
            <tr<?= $on ? '' : ' class="off"' ?>>
              <td class="who"><b><?= $h($g['words']) ?></b><span><?= $h($g['note']) ?></span></td>
              <td data-label="As"><?= $h(Grants::KINDS[$g['kind']] ?? $g['kind']) ?><?= $g['group'] === null ? '' : ', by the group ' . $h($g['group']) ?></td>
              <td data-label="First day"><?= $h(Settings::time($g['startsAt'], 'j M Y')) ?></td>
              <td data-label="Last day"><?= $g['endsAt'] === null ? 'Until it is taken back' : View::day(Games::lastDay($g['endsAt'] . ' UTC')) ?></td>
              <td data-label="State"><?= $states[$g['state']] ?></td>
              <td data-label="By"><?= $h($g['by'] ?? '') ?></td>
              <td><?php if ($may && $on && $g['group'] === null): ?>
                <details<?= (View::$typed['grant'] ?? '') === (string) $g['id'] ? ' open' : '' ?>><summary>Take back</summary>
                  <form method="post" action="<?= $page ?>"><?= $form('customer-take-back') ?><input type="hidden" name="grant" value="<?= $g['id'] ?>"><?= $reason('customer-take-back', '', (string) $g['id']) ?><button class="button quiet" type="submit">Take it back</button></form>
                </details>
              <?php endif ?></td>
            </tr>
          <?php endforeach ?>
        </tbody>
      </table>
    <?php endif ?>
    <?php if ($may): ?>
      <details<?= $open('customer-give') ?>>
        <summary>Give something</summary>
        <form method="post" class="grid narrow" action="<?= $page ?>">
          <?= $form('customer-give') ?>
          <?= $field('customer-give', 'what', 'What', 'all_games:', ['options' => Players::gifts($games)]) ?>
          <?= $field('customer-give', 'kind', 'As', 'complimentary', ['options' => $gifts]) ?>
          <?= $field('customer-give', 'until', 'Last day', '', ['type' => 'date', 'required' => true]) ?>
          <div class="wide"><?= $reason('customer-give') ?></div>
          <button class="button" type="submit">Give</button>
        </form>
      </details>
    <?php endif ?>
    <p class="small">Every game is free at the moment, so this makes a difference only for games in early access and for the time when there may be subscriptions.</p>
  </section>

  <section>
    <h2>What they can play</h2>
    <p class="small"><?= $access['on'] === null ? 'Worked out for a new app on an Android TV, because they have no device of their own.' : 'Worked out for the device they used last: ' . $h($kinds[$access['on']['device']] ?? $access['on']['device']) . ($access['on']['version'] === null ? ', no version' : ', app ' . $h($access['on']['version'])) . '. Another device can have another answer.' ?> The reason is the one that they read.</p>
    <table class="list">
      <thead><tr><th>Game</th><th>May they?</th><th>Why</th></tr></thead>
      <tbody>
        <?php foreach ($access['games'] as $g => $d): ?><tr<?= $d['allowed'] ? '' : ' class="off"' ?>><td class="who"><b><?= $h($games[$g] ?? $g) ?></b></td><td data-label="May they?"><?= $d['allowed'] ? 'Yes' : 'No' ?><?= isset($d['until']) ? ', until ' . View::day(Games::lastDay($d['until'])) : '' ?></td><td data-label="Why"><?= $h($d['text']) ?></td></tr><?php endforeach ?>
        <?php foreach ($access['features'] as $g => $d): ?><tr<?= $d['allowed'] ? '' : ' class="off"' ?>><td class="who"><b><?= $h(Grants::FEATURES[$g] ?? $g) ?></b></td><td data-label="May they?"><?= $d['allowed'] ? 'Yes' : 'No' ?><?= isset($d['until']) ? ', until ' . View::day(Games::lastDay($d['until'])) : '' ?></td><td data-label="Why"><?= $h($d['text']) ?></td></tr><?php endforeach ?>
      </tbody>
    </table>
  </section>

  <section>
    <h2>What the team did</h2>
    <?php if ($team === []): ?><p class="none">Nothing yet.</p><?php else: ?>
      <ol class="history"><?php foreach ($team as $e): ?><li class="k-note"><p><?= $h(ucfirst($e['what'])) ?><?= $e['group'] === null ? '' : ': ' . $h($e['group']) ?><?= $e['words'] === '' ? '' : ': ' . $h($e['words']) ?></p><small><?= $h($e['who'] !== '' ? $e['who'] : 'The server itself') ?>, <?= View::ago($e['at']) ?></small></li><?php endforeach ?></ol>
    <?php endif ?>
  </section>
  <section>
    <h2>What happened to the account</h2>
    <p class="small">The customer reads the same lines on their own page, without the reasons above.</p>
    <?php if ($events === []): ?><p class="none">Nothing yet.</p><?php else: ?>
      <ol class="history"><?php foreach ($events as $e): ?><li><p><?= $h($e['words']) ?></p><small><?= View::ago(strtr($e['at'], ['T' => ' ', 'Z' => ''])) ?></small></li><?php endforeach ?></ol>
    <?php endif ?>
  </section>
</div>
