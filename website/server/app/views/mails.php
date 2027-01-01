<?php use Site\{Config, View}; ?>
<div class="head"><h1>E-mails</h1></div>
<nav class="tabs" aria-label="Which ones">
  <?php foreach (['' => 'All', 'failed' => 'Failed', 'waiting' => 'Waiting', 'sent' => 'Sent', 'off' => 'Not sent'] as $k => $w): ?>
    <a href="<?= View::h(View::link('mails', ['state' => $k])) ?>"<?= $k === $state ? ' aria-current="true"' : '' ?>><?= $w ?></a>
  <?php endforeach ?>
</nav>
<?php if (Config::get('mail.how', 'off') === 'off'): ?><p class="hint">E-mail is switched off in config.php on the server. Mails are kept here and not sent.</p><?php endif ?>
<?php if (!$names): ?><p class="small">Addresses of people with an account show only to owners, after the second step.</p><?php endif ?>
<?php if ($list === []): ?><p class="none big">Nothing here.</p><?php else: ?>
  <table class="list">
    <thead><tr><th>To</th><th>Subject</th><th>State</th><th>Written</th><th></th></tr></thead>
    <tbody>
      <?php foreach ($list as $m): if (!$names && !in_array($m['kind'], ['team', 'customer'], true)) { $m['recipient'] = 'Address hidden'; } ?>
        <tr>
          <td class="who"><?php if ($m['reference']): ?><a href="?p=lead&amp;id=<?= $m['enquiry_id'] ?>"><?= View::h($m['recipient']) ?></a><?php else: ?><?= View::h($m['recipient']) ?><?php endif ?><span><?= ['team' => 'Team', 'customer' => 'Enquirer', 'account' => 'Account', 'goodbye' => 'Deleted account'][$m['kind']] ?? 'Team' ?></span></td>
          <td data-label="Subject"><?= View::h($m['subject']) ?></td>
          <td data-label="State"<?= $m['state'] === 'failed' ? ' class="late"' : '' ?>><?= ['sent' => 'Sent', 'waiting' => $m['tries'] ? 'Tried ' . $m['tries'] . ' times, tries again' : 'Waits', 'sending' => 'Is being sent', 'failed' => 'Failed', 'off' => 'Not sent'][$m['state']] ?><?= $m['problem'] !== '' ? '<span>' . View::h($m['problem']) . '</span>' : '' ?></td>
          <td data-label="Written"><?= View::ago($m['created_at']) ?></td>
          <td><?php if (in_array($m['state'], ['failed', 'off', 'waiting'], true) && Config::get('mail.how', 'off') !== 'off'): ?>
            <form method="post"><?= View::form('mail-again') ?><input type="hidden" name="id" value="<?= $m['id'] ?>"><button class="button quiet" type="submit">Send now</button></form>
          <?php endif ?></td>
        </tr>
      <?php endforeach ?>
    </tbody>
  </table>
  <?= View::pages('mails', ['state' => $state], $n, $total, 50) ?>
<?php endif ?>
