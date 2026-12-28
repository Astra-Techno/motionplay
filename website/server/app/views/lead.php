<?php
use Site\{Auth, Contract, Db, Labels, Money, Settings, View};

$h = View::h(...);
$digits = (string) preg_replace('/\D/', '', $lead['phone']);
// Ten digits from India: WhatsApp wants the country in front.
$whatsapp = ($lead['country'] === 'IN' || ($lead['country'] === '' && preg_match('/^[6-9]\d{9}$/', $digits))) && strlen(ltrim($digits, '0')) === 10 ? '91' . ltrim($digits, '0') : $digits;
$open = in_array($lead['stage'], Labels::OPEN, true);
$id = (int) $lead['id'];
$facts = [
    'About' => Labels::about($lead),
    'Interested in' => Labels::solution($lead['solution']),
    'Installation' => Labels::setup($lead['setup']),
    'They are' => Labels::category($lead['category']),
    'Place' => implode(', ', array_filter([$lead['city'], $lead['region'], Labels::country($lead['country'])])),
    'Space' => Labels::space($lead['space']),
    'Budget' => Labels::budget($lead['budget']),
    'When' => Labels::timeline($lead['timeline']),
    'Prefers' => implode(', ', array_filter([Labels::contactBy($lead['contact_by']), $lead['lang'] === 'ta' ? 'in Tamil' : ''])),
    'Came from' => ($lead['source'] !== '' ? $lead['source'] . ', ' : '') . 'page ' . $lead['page'],
];
// What to ask when calling somebody who filled in the short form.
$unasked = array_keys(array_filter([
    'company' => $lead['company'], 'space' => $lead['space'], 'budget' => $lead['budget'], 'when' => $lead['timeline'],
    'what they have in mind' => $lead['message'], 'country' => $lead['country'],
], static fn($v) => $v === ''));
$calc = $lead['calculator'] ? json_decode($lead['calculator'], true) : null;
$money = ['investment', 'price', 'rental', 'staff', 'venue', 'software', 'maintenance', 'marketing', 'other', 'monthlyRevenue', 'annualRevenue', 'monthlySurplus', 'annualSurplus'];
$number = static fn(string $k, mixed $v) => $v === null ? 'none' : (in_array($k, $money, true)
    ? preg_replace('/\.00$/', '', Money::show((int) round($v * 100), $calc['currency']))
    : rtrim(rtrim(number_format((float) $v, 1), '0'), '.'));
?>
<p class="back"><a href="?p=leads"><?= View::icon('back') ?>Enquiries</a></p>
<div class="head">
  <div>
    <h1><?= $h($lead['name']) ?></h1>
    <p class="sub"><?= $lead['company'] !== '' ? $h($lead['company']) . ' · ' : '' ?><code><?= $h($lead['reference']) ?></code> · <?= Settings::time($lead['created_at']) ?></p>
  </div>
  <?= $lead['spam'] ? '<span class="stage stage-lost">Spam</span>' : View::stage($lead['stage']) ?>
</div>
<?php if ($lead['form'] !== 'full'): ?><p class="quick"><?= View::quick($lead['form']) ?><?= $lead['form'] === 'quick' ? 'Only the short questions were asked. Still open: ' . $h(implode(', ', $unasked)) . '.' : 'It came in by the short form, and they filled in more afterwards.' ?></p><?php endif ?>
<?php if ($lead['stage'] === 'lost'): ?><p class="hint">Lost: <?= $h($lead['lost_reason']) ?></p><?php endif ?>

<div class="reach">
  <?php if ($lead['phone'] !== ''): ?>
    <a class="button" href="tel:<?= $h(preg_replace('/[^\d+]/', '', $lead['phone'])) ?>"><?= View::icon('phone') ?><?= $h($lead['phone']) ?></a>
    <a class="button quiet" href="https://wa.me/<?= $h($whatsapp) ?>" target="_blank" rel="noopener noreferrer">WhatsApp</a>
  <?php endif ?>
  <?php if ($lead['email'] !== ''): ?><a class="button quiet" href="mailto:<?= $h(str_replace('%40', '@', rawurlencode($lead['email']))) ?>?subject=<?= rawurlencode($lead['reference']) ?>"><?= View::icon('mail') ?><?= $h($lead['email']) ?></a><?php endif ?>
</div>
<p class="jump"><a href="#work">Change the stage, the date or the person</a></p>
<div class="lead">
  <div class="tell">

    <?php if ($lead['message'] !== ''): ?><section><h2>Message</h2><p class="words"><?= nl2br($h($lead['message'])) ?></p></section><?php endif ?>
    <?php if ($lead['existing'] !== ''): ?><section><h2>Their present business</h2><p class="words"><?= nl2br($h($lead['existing'])) ?></p></section><?php endif ?>

    <section>
      <h2>Details</h2>
      <dl class="facts"><?php foreach ($facts as $k => $v): if ($v !== ''): ?><div><dt><?= $k ?></dt><dd><?= $h($v) ?></dd></div><?php endif; endforeach ?></dl>
    </section>

    <section>
      <h2>What happened</h2>
      <form method="post" class="note">
        <?= View::form('note') ?><input type="hidden" name="id" value="<?= $id ?>">
        <?= View::field('note', 'Add a note', '', ['type' => 'area', 'rows' => 3, 'maxlength' => 4000, 'required' => true]) ?>
        <button class="button quiet" type="submit">Add the note</button>
      </form>
      <ol class="history">
        <?php foreach ($events as $e): ?>
          <li class="k-<?= $h($e['kind']) ?>"><p><?= nl2br($h($e['words'])) ?></p><small><?= $h($e['person'] ?? ($e['user_id'] === null && !in_array($e['kind'], ['created', 'spam', 'changed', 'added'], true) ? 'Somebody who has left' : 'Website')) ?>, <?= View::ago($e['created_at']) ?></small></li>
        <?php endforeach ?>
      </ol>
    </section>

    <section>
      <h2>Demos</h2>
      <?php if ($demos): ?>
        <ul class="people">
          <?php foreach ($demos as $d): ?>
            <li><a href="?p=demo&amp;id=<?= $d['id'] ?>"><?= Settings::time($d['starts_at'], 'j M Y, H:i') ?><span><?= Labels::demoHow($d['how']) ?><?= $d['person'] ? ', ' . $h($d['person']) : '' ?></span></a><em><?= Labels::demoState($d['state']) ?></em></li>
          <?php endforeach ?>
        </ul>
      <?php endif ?>
      <?php if ($open): ?>
        <details<?= (View::$typed['do'] ?? '') === 'demo-add' ? ' open' : '' ?>>
          <summary>Plan a demo</summary>
          <form method="post" class="grid">
            <?= View::form('demo-add') ?><input type="hidden" name="id" value="<?= $id ?>">
            <?= View::page('demo-fields', ['demo' => null, 'people' => $people, 'user' => $user]) ?>
            <button class="button" type="submit">Plan it</button>
          </form>
        </details>
      <?php elseif (!$demos): ?><p class="none">None.</p><?php endif ?>
    </section>

    <section>
      <h2>Quotations</h2>
      <?php if ($quotes): ?>
        <ul class="people">
          <?php foreach ($quotes as $q1): ?>
            <li><a href="?p=quote&amp;id=<?= $q1['id'] ?>"><?= $h($q1['number']) ?><span><?= $h(Money::show($q1['sums']['total'], $q1['currency'])) ?></span></a><em><?= Labels::quoteState($q1['state']) ?></em></li>
          <?php endforeach ?>
        </ul>
      <?php endif ?>
      <form method="post" class="line">
        <?= View::form('quote-add') ?><input type="hidden" name="id" value="<?= $id ?>">
        <label><span class="hide">Currency</span><select name="currency"><?php $cs = Contract::list('currencies'); echo View::options(array_combine($cs, $cs), Settings::get('currency') ?: 'INR') ?></select></label>
        <button class="button quiet" type="submit">Start a quotation</button>
      </form>
    </section>

    <?php if ($calc): ?>
      <section>
        <h2>From the calculator</h2>
        <p><?= $h(Labels::model($calc['model'])) ?>, <?= $h($calc['scenario']) ?> demand. These are the visitor's own numbers.</p>
        <div class="two">
          <dl class="facts"><?php foreach (Labels::INPUTS as $k => $w): if ((float) ($calc['inputs'][$k] ?? 0) != 0): ?><div><dt><?= $w ?></dt><dd><?= $h($number($k, $calc['inputs'][$k])) ?></dd></div><?php endif; endforeach ?></dl>
          <dl class="facts"><?php foreach (Labels::RESULTS as $k => $w): ?><div><dt><?= $w ?></dt><dd><?= $h($number($k, $calc['results'][$k])) ?></dd></div><?php endforeach ?></dl>
        </div>
      </section>
    <?php endif ?>
  </div>

  <aside id="work">
    <form method="post">
      <?= View::form('stage') ?><input type="hidden" name="id" value="<?= $id ?>">
      <?= View::field('stage', 'Stage', $lead['stage'], ['options' => Labels::STAGES, 'data-shows' => 'why']) ?>
      <div data-when="lost"<?= (View::$typed['stage'] ?? $lead['stage']) === 'lost' ? '' : ' data-off' ?>><?= View::field('why', 'Why was it lost?', $lead['lost_reason'], ['maxlength' => 200]) ?></div>
      <button class="button" type="submit">Change the stage</button>
    </form>
    <?php if ($open): ?>
      <form method="post">
        <?= View::form('follow-up') ?><input type="hidden" name="id" value="<?= $id ?>">
        <?= View::field('day', 'Follow up on', $lead['follow_up_on'], ['type' => 'date', 'key' => '-follow']) ?>
        <button class="button quiet" type="submit">Save the date</button>
      </form>
    <?php endif ?>
    <?php if (Auth::may($user, 'assign')): ?>
      <form method="post">
        <?= View::form('owner') ?><input type="hidden" name="id" value="<?= $id ?>">
        <?= View::field('owner', 'Given to', $lead['owner_id'], ['options' => ['' => 'Nobody yet'] + $people]) ?>
        <button class="button quiet" type="submit">Give it</button>
      </form>
    <?php elseif ($lead['owner']): ?><p>Given to <b><?= $h($lead['owner']) ?></b></p><?php endif ?>

    <dl class="facts small">
      <div><dt>Agreed to privacy</dt><dd><?= Settings::time($lead['consent_at']) ?>, version <?= $h($lead['consent_version']) ?></dd></div>
      <?php foreach ($mails as $m): ?>
        <div><dt><?= $m['kind'] === 'customer' ? 'Confirmation' : 'Notice to the team' ?></dt><dd class="<?= $m['state'] === 'failed' ? 'late' : '' ?>"><?= ['sent' => 'sent', 'waiting' => 'waits to be sent', 'sending' => 'is being sent', 'failed' => 'failed: ' . $h($m['problem']), 'off' => 'not sent, e-mail is off'][$m['state']] ?></dd></div>
      <?php endforeach ?>
    </dl>
    <?php if (Auth::may($user, 'all')): ?>
      <form method="post">
        <?= View::form('spam') ?><input type="hidden" name="id" value="<?= $id ?>"><input type="hidden" name="spam" value="<?= $lead['spam'] ? '0' : '1' ?>">
        <button class="plain" type="submit"><?= $lead['spam'] ? 'This is not spam' : 'Mark as spam' ?></button>
      </form>
    <?php endif ?>
    <?php if (Auth::may($user, 'delete')): ?>
      <details>
        <summary>Delete for good</summary>
        <form method="post">
          <?= View::form('delete-lead') ?><input type="hidden" name="id" value="<?= $id ?>">
          <p>The enquiry goes with its notes, demos, quotations and mails. It cannot be brought back.</p>
          <?= View::field('reference', 'Type ' . $lead['reference'], '', ['autocomplete' => 'off', 'required' => true]) ?>
          <button class="button danger" type="submit">Delete</button>
        </form>
      </details>
    <?php endif ?>
  </aside>
</div>
