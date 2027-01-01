<?php use Site\{Labels, View}; ?>
<div class="head"><h1>People</h1></div>
<?php if ($made): ?>
  <div class="made" role="status">
    <p><b>Give this link to the person yourself.</b> They choose their password with it. It works once, for three days, and is not shown again.</p>
    <p class="line"><input readonly value="<?= View::h($made) ?>" aria-label="Link to choose a password" data-copy><button class="button" type="button" data-copy-button hidden>Copy</button></p>
  </div>
<?php endif ?>
<table class="list">
  <thead><tr><th>Name</th><th>Role</th><th>Last signed in</th><th></th></tr></thead>
  <tbody>
    <?php foreach ($list as $r): ?>
      <tr<?= $r['active'] ? '' : ' class="off"' ?>>
        <td class="who"><b><?= View::h($r['name']) ?></b><span><?= View::h($r['email']) ?></span></td>
        <td data-label="Role">
          <form method="post" class="line"><?= View::form('person-role') ?><input type="hidden" name="id" value="<?= $r['id'] ?>">
            <select name="role" aria-label="Role of <?= View::h($r['name']) ?>"><?= View::options(Labels::ROLES, $r['role']) ?></select><button class="button quiet" type="submit">Change</button></form>
        </td>
        <td data-label="Last signed in"><?= !$r['active'] ? 'Locked out' : ($r['last_login_at'] ? View::ago($r['last_login_at']) : ($r['password_hash'] ? 'Never' : 'Has no password yet')) ?></td>
        <td><div class="line">
          <?php if ($r['active']): ?><form method="post"><?= View::form('person-link') ?><input type="hidden" name="id" value="<?= $r['id'] ?>"><button class="button quiet" type="submit">New password link</button></form><?php endif ?>
          <?php if (($r['step_secret'] ?? null) !== null && (int) $r['id'] !== (int) $user['id']): ?><form method="post"><?= View::form('step-reset') ?><input type="hidden" name="id" value="<?= $r['id'] ?>"><button class="button quiet" type="submit">Reset second step</button></form><?php endif ?>
          <?php if ((int) $r['id'] !== (int) $user['id']): ?><form method="post"><?= View::form('person-active') ?><input type="hidden" name="id" value="<?= $r['id'] ?>"><input type="hidden" name="active" value="<?= $r['active'] ? '0' : '1' ?>"><button class="button quiet" type="submit"><?= $r['active'] ? 'Lock out' : 'Let in again' ?></button></form><?php endif ?>
        </div></td>
      </tr>
    <?php endforeach ?>
  </tbody>
</table>
<section>
  <h2>Add somebody</h2>
  <form method="post" class="grid narrow">
    <?= View::form('person-add') ?>
    <?= View::field('name', 'Name', '', ['required' => true, 'maxlength' => 80, 'autocomplete' => 'off']) ?>
    <?= View::field('email', 'E-mail', '', ['type' => 'email', 'required' => true, 'autocomplete' => 'off']) ?>
    <?= View::field('role', 'Role', 'agent', ['options' => Labels::ROLES]) ?>
    <button class="button" type="submit">Add and make a link</button>
  </form>
  <ul class="small"><?php foreach (Labels::ROLES as $k => $w): ?><li><b><?= $w ?>:</b> <?= Labels::ROLE_HELP[$k] ?></li><?php endforeach ?></ul>
</section>
