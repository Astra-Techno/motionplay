<?php use Site\{Labels, Settings, View}; ?>
<p class="back"><a href="?p=lead&amp;id=<?= $demo['enquiry_id'] ?>"><?= View::icon('back') ?><?= View::h($demo['customer']) ?></a></p>
<div class="head"><div><h1>Demo</h1><p class="sub"><?= View::h($demo['company'] !== '' ? $demo['company'] : $demo['customer']) ?> · <?= Settings::time($demo['starts_at'], 'l j F Y, H:i') ?></p></div></div>
<form method="post" class="grid narrow">
  <?= View::form('demo-save') ?><input type="hidden" name="id" value="<?= $demo['id'] ?>">
  <?= View::page('demo-fields', ['demo' => $demo, 'people' => $people, 'user' => $user]) ?>
  <?= View::field('state', 'How it went', $demo['state'], ['options' => Labels::DEMO_STATES]) ?>
  <?= View::field('next', 'Follow up on', $demo['follow_up_on'], ['type' => 'date']) ?>
  <div class="wide"><?= View::field('outcome', 'What came out of it', $demo['outcome'], ['type' => 'area', 'rows' => 5, 'maxlength' => 3000]) ?></div>
  <button class="button" type="submit">Save</button>
</form>
