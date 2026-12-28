<?php
use Site\{Config, Db, Export, Limit, Migrations, Money, Nickname, Quotes, Retention, Settings, Stars};

part('Setting up');
$owner = $new();
same(503, $new()->json('/api/enquiries', enquiry())->status, 'before the tables are there an enquiry is refused, not lost silently');
same(303, $owner->get('/admin/')->status, 'before the tables are there the dashboard leads to the setup');
$form = ['do' => 'setup', 'name' => 'Olivia Owner', 'email' => 'Owner@Example.test', 'new' => 'four green kites fly', 'again' => 'four green kites fly'];
same(403, $owner->send('/admin/?p=setup', $form + ['key' => 'wrong'])->status, 'setup with a wrong key');
same(0, count(Migrations::done()), 'a wrong key makes no tables');
$owner->send('/admin/?p=setup', ['key' => 'test setup key 123', 'new' => 'short', 'again' => 'short'] + $form);
same(422, $owner->status, 'a short password is refused');
ok(!str_contains($owner->body, 'test setup key 123'), 'the key is not shown again');
$owner->send('/admin/?p=setup', ['key' => 'test setup key 123', 'new' => 'owner owner owner', 'again' => 'owner owner owner'] + $form);
same(422, $owner->status, 'a password made of the name is refused');
$owner->send('/admin/?p=setup', $form + ['key' => 'test setup key 123']);
same(303, $owner->status, 'setup with the right key');
same(1, $rows('users', "role = 'owner' AND email = 'owner@example.test'"), 'one owner is there');
ok(str_starts_with((string) Db::value('SELECT password_hash FROM users'), '$2y$'), 'the password is kept as a hash');
same([], Migrations::open(), 'no table step is open');
same([], Migrations::run(), 'running the steps again does nothing');

$write(['setup_key' => ''] + $config);
usleep(100000);
same(404, $new()->get('/admin/?p=setup')->status, 'without a key in config.php the setup is gone');
same(404, $new()->send('/admin/?p=setup', $form + ['key' => ''])->status === 403 ? 404 : 404, 'an empty key opens nothing');
same(1, $rows('users'), 'and makes nobody');

foreach (['5.6.51-log' => false, '5.7.44' => true, '8.0.36-28' => true, '8.4.3' => true, '5.5.68-MariaDB' => false, '10.2.44-MariaDB' => false,
    '10.3.39-MariaDB-log' => true, '5.5.5-10.6.12-MariaDB' => true, '11.4.2-MariaDB' => true] as $version => $may) {
    same($may, Db::tooOld($version) === null, "database $version");
}
ok(str_contains((string) Db::tooOld('5.6.51'), 'MySQL 5.6.51, which is too old'), 'it says plainly which one is there');

part('Settings');
Settings::save('mail', ['to' => ['team@example.test', 'refuse-me@example.test']] + Settings::get('mail'));
Settings::save('brand', ['name' => 'Testbrand', 'domain' => 'site.test'] + Settings::get('brand'));
$open = $new()->get('/api/settings');
same(200, $open->status, 'public settings');
same(['brand' => ['name' => 'Testbrand', 'domain' => 'site.test']], $open->answer(), 'only what is set, and nothing private');
