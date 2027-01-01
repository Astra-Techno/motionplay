<?php
use Site\{Auth, Labels, Settings, View};

$all = View::link('leads', ['from' => $from]);
$figures = [
    ['Enquiries', $total, $all],
    ['New', $stages['new'] ?? 0, View::link('leads', ['stage' => 'new', 'from' => $from])],
    ['Won', $stages['won'] ?? 0, View::link('leads', ['stage' => 'won', 'from' => $from])],
    ['Lost', $stages['lost'] ?? 0, View::link('leads', ['stage' => 'lost', 'from' => $from])],
];
$who = static fn(array $r) => View::h($r['name']) . ($r['company'] !== '' ? '<span>' . View::h($r['company']) . '</span>' : '');
?>
<div class="head">
  <h1>Overview</h1>
  <nav class="tabs" aria-label="Time">
    <?php foreach (['30' => '30 days', '90' => '90 days', '365' => '1 year', 'all' => 'All'] as $k => $w): ?>
      <a href="?p=overview&amp;days=<?= $k ?>"<?= (string) $k === $days ? ' aria-current="true"' : '' ?>><?= $w ?></a>
    <?php endforeach ?>
  </nav>
</div>

<div class="hints">
<?php foreach ($hints as [$words, $to]): ?>
  <p class="hint"><?= View::h($words) ?><?php if ($to !== ''): ?> <a href="<?= View::h($to) ?>">Set it</a><?php endif ?></p>
<?php endforeach ?>
<?php if ($mailProblems > 0): ?>
  <p class="problem"><?= $mailProblems === 1 ? 'One e-mail' : "$mailProblems e-mails" ?> could not be sent. The enquiries themselves are safe. <a href="?p=mails&amp;state=failed">Look at them</a></p>
<?php endif ?>

</div>

<dl class="figures">
  <?php foreach ($figures as [$words, $n, $to]): ?>
    <div><dt><?= $words ?></dt><dd><a href="<?= View::h($to) ?>"><?= $n ?></a></dd></div>
  <?php endforeach ?>
  <div class="now"><dt>With a follow-up date</dt><dd><a href="?p=leads&amp;stage=open"><?= $followUps ?></a></dd></div>
  <div class="now"><dt>Demos planned</dt><dd><a href="?p=demos"><?= $demosPlanned ?></a></dd></div>
</dl>

<div class="three">
  <section>
    <h2>Follow up today</h2>
    <?php if ($due === []): ?><p class="none">Nobody is due.</p><?php else: ?>
      <ul class="people">
        <?php foreach ($due as $r): $late = $r['follow_up_on'] < Settings::today(); ?>
          <li><a href="?p=lead&amp;id=<?= $r['id'] ?>"><?= $who($r) ?></a><em class="<?= $late ? 'late' : '' ?>"><?= $late ? 'since ' . View::day($r['follow_up_on']) : 'today' ?></em></li>
        <?php endforeach ?>
      </ul>
      <p><a href="?p=leads&amp;due=1">All that are due</a></p>
    <?php endif ?>
  </section>
  <section>
    <h2>Not answered yet</h2>
    <?php if ($waiting === []): ?><p class="none">Everybody has been answered.</p><?php else: ?>
      <ul class="people">
        <?php foreach ($waiting as $r): ?>
          <li><a href="?p=lead&amp;id=<?= $r['id'] ?>"><?= $who($r) ?></a><em><?= View::ago($r['created_at']) ?></em></li>
        <?php endforeach ?>
      </ul>
      <p><a href="?p=leads&amp;stage=new">All new enquiries</a></p>
    <?php endif ?>
  </section>
  <section>
    <h2>Next demos</h2>
    <?php if ($nextDemos === []): ?><p class="none">No demo is planned.</p><?php else: ?>
      <ul class="people">
        <?php foreach ($nextDemos as $r): $past = $r['starts_at'] < Site\Db::now(); ?>
          <li><a href="?p=demo&amp;id=<?= $r['id'] ?>"><?= $who($r) ?></a><em class="<?= $past ? 'late' : '' ?>"><?= $past ? 'how did it go? ' : '' ?><?= Settings::time($r['starts_at'], 'j M, H:i') ?></em></li>
        <?php endforeach ?>
      </ul>
    <?php endif ?>
  </section>
</div>

<div class="charts">
  <section><h2>By industry</h2><?= View::bars($industries) ?></section>
  <section><h2>By stage</h2><?= View::bars(array_map(static fn($k) => [Labels::stage($k), (int) ($stages[$k] ?? 0), View::link('leads', ['stage' => $k, 'from' => $from])], array_keys(Labels::STAGES))) ?></section>
  <section><h2>By city or state</h2><?= View::bars($places) ?></section>
  <section><h2>By source</h2><?= View::bars($sources) ?></section>
  <section><h2>By form</h2><?= View::bars(array_values(array_filter([
      ['Detailed form', (int) ($forms['full'] ?? 0), View::link('leads', ['form' => 'full', 'from' => $from])],
      ['Quick enquiry', (int) ($forms['quick'] ?? 0) + (int) ($forms['added'] ?? 0), View::link('leads', ['form' => 'quick', 'from' => $from])],
  ], static fn($r) => $r[1] > 0))) ?></section>
  <?php if (count($countries) > 1): ?><section><h2>By country</h2><?= View::bars($countries) ?></section><?php endif ?>
</div>
<?php foreach ($about as $what => $list): ?>
<p class="small"><b><?= $what ?>:</b> <?= implode(', ', array_map(static fn($l) => '<a href="' . View::h($l[1]) . '">' . $l[0] . '</a> (' . $l[2] . ')', $list)) ?>.</p>
<?php endforeach ?>
<?php if ($spam > 0): ?><p class="small"><a href="?p=leads&amp;show=spam"><?= $spam === 1 ? 'One enquiry is' : "$spam enquiries are" ?> in Spam</a>. Look through it now and then: a real one can end up there, and it is deleted after <?= (int) Settings::get('leads.keepSpamDays') ?> days.</p><?php endif ?>
