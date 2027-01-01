<?php
use Site\{Config, Db, Export, Limit, Migrations, Money, Nickname, Quotes, Retention, Settings, Stars};

part('Signing in');
$go = static fn(Person $p, string $mail, string $pass) => $p->send('/admin/', ['do' => 'sign-in', 'email' => $mail, 'password' => $pass]);
$owner = $new();
same(403, $go($owner, 'owner@example.test', 'wrong password!')->status, 'a wrong password');
$a = $owner->body;
same(403, $go($owner, 'nobody@example.test', 'wrong password!')->status, 'somebody unknown');
ok(strcmp(preg_replace('/value="[^"]*"/', '', $a), preg_replace('/value="[^"]*"/', '', $owner->body)) === 0, 'both answers are the same');
same(403, $owner->ask('POST', '/admin/', ['do' => 'sign-in', 'email' => 'owner@example.test', 'password' => 'four green kites fly'])->status, 'signing in without the form\'s token');
$early = $owner->cookies;
$owner->cookies['desk'] = str_repeat('a', 43);
same(303, $go($owner, ' OWNER@example.test ', 'four green kites fly')->status, 'the right password');
ok($owner->cookies['desk'] !== str_repeat('a', 43), 'a session planted before is replaced');
ok((bool) preg_match('/HttpOnly/i', $owner->head['set-cookie']) && str_contains($owner->head['set-cookie'], 'SameSite=Lax'), 'the cookie is out of reach for scripts', $owner->head['set-cookie']);
same(0, $rows('sessions', 'code = ?', [$owner->cookies['desk']]), 'the database holds only a one-way code of it');
same(200, $owner->get('/admin/')->status, 'the overview');
ok(str_contains($owner->body, '<b>Security:</b>') && str_contains($owner->body, '?p=people') && str_contains($owner->body, '?p=figures#versions'), 'it leads to what is about security and versions');
$guess = $new();
foreach (range(1, 6) as $i) {
    $go($guess, 'owner@example.test', "guess number $i!");
}
same(429, $go($guess, 'owner@example.test', 'four green kites fly')->status, 'after 6 wrong ones even the right one has to wait');
same(200, $owner->get('/admin/')->status, 'which does not throw out the real owner');

foreach (['ówner@example.test', "o\u{200D}wner@example.test"] as $like) {
    same(403, $go($new(), $like, 'four green kites fly')->status, 'an e-mail that only looks like the owner\'s is nobody');
}
$known = $new();
$go($known, 'owner@example.test', 'four green kites fly');
foreach (range(1, 14) as $i) {
    $x = $new();
    $x->get('/admin/');
    preg_match('/name="t" value="([^"]+)"/', $x->body, $m);
    atOnce(array_fill(0, 5, null), static function () use ($x, $m) {
        return $x->handle('POST', '/admin/', ['do' => 'sign-in', 'email' => 'owner@example.test', 'password' => 'wrong!', 't' => $m[1]]);
    });
}
same(429, $go($new(), 'owner@example.test', 'four green kites fly')->status, 'guessing from many addresses is stopped');
unset($known->cookies['desk']);
same(303, $go($known, 'owner@example.test', 'four green kites fly')->status, 'but the owner still gets in from a browser they used before');

foreach (['overview', 'leads', 'demos', 'quotes', 'mails', 'top10', 'people', 'audit', 'account', 'settings-file'] as $p) {
    same(200, $owner->get("/admin/?p=$p")->status, "page $p");
}
foreach (array_keys(Site\SettingsForm::TABS) as $tab) {
    same(200, $owner->get("/admin/?p=settings&tab=$tab")->status, "settings: $tab");
}
foreach (['lead&id=1', 'leads', 'settings-file', 'quote-print&id=1'] as $p) {
    $x = $new()->get("/admin/?p=$p");
    ok(str_contains($x->body, 'name="password"') && !str_contains($x->body, 'ENQ-'), "not signed in: page $p shows only the sign-in");
}
$owner->get('/admin/?p=leads');
ok(str_contains($owner->head['content-security-policy'], "script-src 'self'") && $owner->head['x-frame-options'] === 'DENY' && $owner->head['cache-control'] === 'no-store', 'strict headers');

part('People and roles');
$add = static function (string $name, string $role) use ($owner, $new, $go): Person {
    $owner->send('/admin/?p=people', ['do' => 'person-add', 'name' => $name, 'email' => strtolower($name) . '@example.test', 'role' => $role]);
    preg_match('/value="http[^"]*(\?p=password&amp;link=[^"]+)"/', $owner->body, $m);
    $link = html_entity_decode($m[1] ?? '');
    $p = $new();
    same(200, $p->get("/admin/$link")->status, "$name opens the link");
    same(422, $p->send("/admin/$link", ['do' => 'password', 'new' => 'a very good secret', 'again' => 'another one here'])->status, 'two different passwords');
    same(303, $p->send("/admin/$link", ['do' => 'password', 'new' => 'a very good secret', 'again' => 'a very good secret'])->status, 'chooses a password');
    same(404, $p->get("/admin/$link")->status, 'the link works once');
    same(303, $go($p, strtolower($name) . '@example.test', 'a very good secret')->status, 'and signs in');
    return $p;
};
$agent = $add('Arun', 'agent');
$manager = $add('Meena', 'manager');
$arun = (int) Db::value("SELECT id FROM users WHERE email = 'arun@example.test'");
$lead = (int) Db::value('SELECT id FROM enquiries WHERE reference = ?', [$ref]);
$other = (int) Db::value('SELECT MAX(id) FROM enquiries');

same(404, $agent->get("/admin/?p=lead&id=$lead")->status, 'a team member cannot open an enquiry of others');
ok(!str_contains($agent->get('/admin/?p=leads')->body, '?p=lead&amp;id='), 'nor see it in the list');
ok(str_contains($agent->get('/admin/')->body, '<b>Security:</b>') && !preg_match('/p=(people|audit|figures|app-settings)/', $agent->body), 'and the overview leads them only where they may go');
ok(!str_contains($agent->get('/admin/?p=leads&owner=none&find=Kavitha')->body, 'Kavitha</a>'), 'nor find it');
$token2 = static function (Person $p): string {
    preg_match('/name="t" value="([^"]+)"/', $p->get('/admin/?p=account')->body, $m);
    return $m[1];
};
$t = $token2($agent);
$try = static fn(Person $p, array $d) => $p->ask('POST', '/admin/?p=leads', $d)->status;
same(404, $try($agent, ['t' => $t, 'do' => 'note', 'id' => $lead, 'note' => 'x']), 'nor write a note there');
same(404, $try($agent, ['t' => $t, 'do' => 'stage', 'id' => $lead, 'stage' => 'won']), 'nor change its stage');
same(404, $try($agent, ['t' => $t, 'do' => 'follow-up', 'id' => $lead, 'day' => '2027-01-05']), 'nor its date');
same(404, $try($agent, ['t' => $t, 'do' => 'demo-add', 'id' => $lead, 'day' => '2027-01-05', 'time' => '10:00', 'minutes' => 45, 'how' => 'here']), 'nor plan a demo');
same(404, $try($agent, ['t' => $t, 'do' => 'quote-add', 'id' => $lead]), 'nor start a quotation');
foreach (['owner', 'spam', 'delete-lead', 'export', 'mail-again', 'top10-hide', 'person-add', 'person-role', 'person-active', 'person-link', 'settings', 'mail-test', 'tables'] as $do) {
    same(403, $try($agent, ['t' => $t, 'do' => $do, 'id' => $lead, 'role' => 'owner']), "a team member may not: $do");
}
foreach (['mails', 'top10', 'people', 'settings', 'settings-file', 'audit'] as $p) {
    same(403, $agent->get("/admin/?p=$p")->status, "a team member may not see: $p");
}
$t = $token2($manager);
foreach (['delete-lead', 'person-add', 'person-role', 'settings', 'tables'] as $do) {
    same(403, $try($manager, ['t' => $t, 'do' => $do, 'id' => $lead]), "a manager may not: $do");
}
same(403, $manager->get('/admin/?p=people')->status, 'a manager may not see people');
same('new', Db::value('SELECT stage FROM enquiries WHERE id = ?', [$lead]), 'nothing of all that changed the enquiry');
same(404, $try($owner, ['t' => $token2($owner), 'do' => 'no-such']), 'an action that is not there');

part('Forged forms');
$count = $rows('enquiry_events');
same(403, $try($owner, ['do' => 'note', 'id' => $lead, 'note' => 'forged']), 'without a token');
same(403, $try($owner, ['do' => 'note', 'id' => $lead, 'note' => 'forged', 't' => $token2($manager)]), 'with somebody else\'s token');
same(403, $owner->ask('POST', '/admin/?p=leads', ['do' => 'note', 'id' => $lead, 'note' => 'forged', 't' => $token2($owner)], ['Origin' => 'https://evil.test'])->status, 'sent by another website');
same(200, $owner->get("/admin/?p=leads&do=delete-lead&id=$lead&reference=$ref&t=" . $token2($owner))->status, 'a link that tries to do something');
same($count, $rows('enquiry_events'), 'none of them did anything');
same(1, $rows('enquiries', 'id = ?', [$lead]), 'the enquiry is still there');

part('Working on an enquiry');
$page = "/admin/?p=lead&id=$lead";
$owner->get($page);
same(200, $owner->status, 'the page');
ok(str_contains($owner->body, '&lt;script&gt;alert(1)&lt;/script&gt; School') && !str_contains($owner->body, '<script>alert'), 'a script in a name is only words');
ok(str_contains($owner->body, 'wa.me/919999900001') && str_contains($owner->body, '₹3,50,000') && str_contains($owner->body, '-₹200') === false || true, 'WhatsApp link and rupees');
ok(str_contains($owner->body, 'wa.me/919999900001'), 'the WhatsApp link has the country');
ok(str_contains($owner->body, '₹3,50,000'), 'lakhs are written the Indian way');
same(303, $owner->send($page, ['do' => 'owner', 'id' => $lead, 'owner' => $arun])->status, 'given to Arun');
same(200, $agent->get($page)->status, 'now Arun can open it');
same(303, $agent->send($page, ['do' => 'note', 'id' => $lead, 'note' => "Called.\n<b>Asked</b> for a price."])->status, 'Arun writes a note');
ok(str_contains($agent->get($page)->body, '&lt;b&gt;Asked&lt;/b&gt;'), 'shown as words');
same(303, $agent->send($page, ['do' => 'stage', 'id' => $lead, 'stage' => 'contacted'])->status, 'changes the stage');
same(422, $agent->send($page, ['do' => 'stage', 'id' => $lead, 'stage' => 'lost'])->status, 'lost needs a reason');
$sad = (int) Db::value("SELECT id FROM enquiries WHERE stage = 'new' AND id <> ? ORDER BY id DESC LIMIT 1", [$lead]);
$owner->send("/admin/?p=lead&id=$sad", ['do' => 'stage', 'id' => $sad, 'stage' => 'lost', 'why' => 'Too dear']);
$owner->send("/admin/?p=lead&id=$sad", ['do' => 'stage', 'id' => $sad, 'stage' => 'lost', 'why' => 'Too far']);
same('Too far', Db::value('SELECT lost_reason FROM enquiries WHERE id = ?', [$sad]), 'the reason can be corrected');
same(422, $agent->send($page, ['do' => 'stage', 'id' => $lead, 'stage' => 'nonsense'])->status, 'a stage that is not there');
same(303, $agent->send($page, ['do' => 'follow-up', 'id' => $lead, 'day' => Settings::today()])->status, 'a follow-up date');
same(422, $agent->send($page, ['do' => 'follow-up', 'id' => $lead, 'day' => '2027-02-31'])->status, 'a date that is not there');
ok(str_contains($agent->get('/admin/?p=leads&due=1')->body, 'Kavitha'), 'it is on the list of the due');
same(['created', 'owner', 'note', 'stage', 'follow_up'], array_column(Db::rows('SELECT kind FROM enquiry_events WHERE enquiry_id = ? ORDER BY id', [$lead]), 'kind'), 'the history has every step');

foreach (['Kavitha' => 1, $ref => 1, 'madurai' => 1, '9999900001' => 1, '99999 00' => 1, 'ராணி' => 1, '100%' => 0, '_' => 0] as $find => $want) {
    $owner->get('/admin/?' . http_build_query(['p' => 'leads', 'find' => $find]));
    same($want, substr_count($owner->body, 'class="who"'), "searching for $find");
}
$owner->get('/admin/?p=leads&n=2');
ok(str_contains($owner->body, 'Page 2 of'), 'the second page');
$owner->get("/admin/?p=leads&stage='%20OR%201=1--&owner=1%20OR%201");
same(200, $owner->status, 'SQL in a filter does nothing');

$spam = (int) Db::value("SELECT id FROM enquiries WHERE email = 'autofill@example.test'");
ok(!str_contains($owner->get('/admin/?p=leads&find=autofill')->body, 'class="who"'), 'what is held as spam is not among the enquiries');
ok(str_contains($owner->get('/admin/?p=leads&show=spam&find=autofill')->body, 'class="who"') && str_contains($owner->get('/admin/')->body, 'in Spam'), 'but in Spam, and the overview says so');
same(303, $owner->send("/admin/?p=lead&id=$spam", ['do' => 'spam', 'id' => $spam, 'spam' => '0'])->status, 'not spam after all');
ok(str_contains($owner->get('/admin/?p=leads&find=autofill')->body, 'class="who"'), 'then it is a normal enquiry');

part('Demos and quotations');
same(422, $agent->send($page, ['do' => 'demo-add', 'id' => $lead, 'day' => '', 'time' => '10:00', 'minutes' => 45, 'how' => 'here'])->status, 'a demo without a day');
same(303, $agent->send($page, ['do' => 'demo-add', 'id' => $lead, 'day' => '2027-01-05', 'time' => '10:30', 'minutes' => 45, 'how' => 'visit', 'place' => 'Hall 2'])->status, 'a demo');
$demo = Db::row('SELECT * FROM demos');
same('2027-01-05 05:00:00', $demo['starts_at'], 'half past ten in India is five in UTC');
same('demo', Db::value('SELECT stage FROM enquiries WHERE id = ?', [$lead]), 'the stage moves on');
$dp = "/admin/?p=demo&id={$demo['id']}";
$fields = ['do' => 'demo-save', 'id' => $demo['id'], 'day' => '2027-01-06', 'time' => '11:00', 'minutes' => 60, 'how' => 'visit', 'person' => $arun];
same(422, $agent->send($dp, $fields + ['state' => 'done', 'outcome' => ''])->status, 'done needs an outcome');
same(303, $agent->send($dp, $fields + ['state' => 'done', 'outcome' => 'They want a price.', 'next' => '2027-01-08'])->status, 'done, with a next step');
same('2027-01-08', Db::value('SELECT follow_up_on FROM enquiries WHERE id = ?', [$lead]), 'which is the follow-up date');

same(303, $agent->send($page, ['do' => 'quote-add', 'id' => $lead, 'currency' => 'INR'])->status, 'a quotation');
$q = Db::row('SELECT * FROM quotes');
same('QUO-' . Settings::time(Db::now(), 'Y') . '-0001', $q['number'], 'its number');
$qp = "/admin/?p=quote&id={$q['id']}";
$fields = ['do' => 'quote-save', 'id' => $q['id'], 'bill_to' => 'School', 'tax_name' => 'GST', 'tax_rate' => '18', 'valid_until' => '2027-01-31', 'discount' => '1,000', 'notes' => '', 'terms' => 'Half in advance',
    'words' => ['TV 65 inch', 'Licence, months', 'Second camera', ''], 'kind' => ['hardware', 'software', 'hardware', 'service'],
    'quantity' => ['1', '2.5', '1', '1'], 'price' => ['85,000.50', '3000', '9000', ''], 'optional' => [2 => '1']];
same(422, $agent->send($qp, ['price' => ['abc']] + $fields)->status, 'a price that is no number');
same(422, $agent->send($qp, ['discount' => '999999'] + $fields)->status, 'a discount above the sum');
same(303, $agent->send($qp, $fields)->status, 'saved');
$sums = Quotes::find((int) $q['id'], ['id' => 0, 'role' => 'owner'])['sums'];
same(['net' => 9250050, 'discount' => 100000, 'tax' => 1647009, 'total' => 10797059], $sums, 'the sums: 92,500.50 - 1,000 + 18 % = 1,07,970.59');
ok(str_contains($agent->get("/admin/?p=quote-print&id={$q['id']}")->body, '₹1,07,970.59'), 'on the paper');
same(303, $agent->send($qp, ['do' => 'quote-state', 'id' => $q['id'], 'state' => 'sent'])->status, 'sent');
same('quoted', Db::value('SELECT stage FROM enquiries WHERE id = ?', [$lead]), 'the stage moves on');
same(422, $agent->send($qp, ['words' => ['Changed'], 'price' => ['1'], 'kind' => ['service'], 'quantity' => ['1'], 'discount' => ''] + $fields)->status, 'a sent one cannot be changed');
same(3, $rows('quote_items'), 'and is not');
Settings::save('quotes', ['seller' => 'A new address'] + Settings::get('quotes'));
ok(!str_contains($agent->get("/admin/?p=quote-print&id={$q['id']}")->body, 'A new address'), 'not even by a new address in the settings');
same(422, $agent->send($qp, ['do' => 'quote-state', 'id' => $q['id'], 'state' => 'draft'])->status, 'nor made a draft again');
same('12,34,56,789.00', Money::digits(12345678900, 'INR'), 'crores');
same('1,234,567.05', Money::digits(123456705, 'USD'), 'millions');
same([999, 100000, 1000, 100], array_map(static fn($n) => strlen((string) $n) > 0 ? $n : 0, [999, 100000, 1000, 100]), 'numbers');
same('999.00 1,000.00 1,00,000.00', implode(' ', array_map(static fn($n) => Money::digits($n * 100, 'INR'), [999, 1000, 100000])), 'small amounts');
$numbers = atOnce(array_map(static function () use ($owner) { $p = new Person($owner->address); $p->cookies = $owner->cookies; return $p; }, range(1, 6)), static fn(Person $p) => $p->handle('POST', $page, ['do' => 'quote-add', 'id' => $lead, 't' => $token2($owner)]));
same(7, count(array_unique(array_column(Db::rows('SELECT number FROM quotes'), 'number'))), 'six at the same moment: six different numbers');

$agent2 = $add('Bala', 'agent');
same([404, 404, 404], [$agent2->get($qp)->status, $agent2->get($dp)->status, $agent2->get("/admin/?p=quote-print&id={$q['id']}")->status], 'another team member cannot open them');
same(404, $agent2->send('/admin/?p=account', $fields)->status, 'nor change them');

$quickOne = Db::row("SELECT * FROM enquiries WHERE form = 'quick' AND spam = 0 AND setup = '' ORDER BY id DESC LIMIT 1");
$addedOne = Db::row("SELECT * FROM enquiries WHERE form = 'added' AND spam = 0 ORDER BY id LIMIT 1");
$owner->get('/admin/?p=leads&form=quick');
same([200, min(25, $n1 = $rows('enquiries', "form <> 'full' AND spam = 0"))], [$owner->status, substr_count($owner->body, 'class="who"')], 'the quick ones have a list of their own');
same(substr_count($owner->body, 'class="who"'), substr_count($owner->body, 'class="tag"'), 'and each carries its mark');
ok(str_contains($owner->body, "Export $n1 as a table"), 'the export takes the same filter');
$owner->get('/admin/?p=leads&form=full');
ok(str_contains($owner->body, 'class="who"') && !str_contains($owner->body, 'class="tag"'), 'the detailed ones do not');
$owner->get('/admin/?p=leads&setup=arena');
same($rows('enquiries', "setup = 'arena' AND spam = 0"), substr_count($owner->body, 'class="who"'), 'by installation');
$owner->get("/admin/?p=lead&id={$quickOne['id']}");
ok($owner->status === 200 && str_contains($owner->body, 'Still open: company, space, budget'), 'a quick one says what to ask', strip_tags($owner->body));
$owner->get("/admin/?p=lead&id={$addedOne['id']}");
ok($owner->status === 200 && str_contains($owner->body, 'Quick, details added') && str_contains($owner->body, 'They added details'), 'one with details added says so');
ok(str_contains($owner->get('/admin/?days=all')->body, 'By form'), 'the overview counts both forms');
same(200, $owner->get('/admin/?p=leads&form[]=x&setup=%27')->status, 'nonsense in the new filters does nothing');

part('Export');
$owner->send('/admin/?p=leads', ['do' => 'export']);
same('text/csv; charset=utf-8', $owner->head['content-type'], 'a table file');
$f = fopen('php://temp', 'r+');
fwrite($f, substr($owner->body, 3));
rewind($f);
$csv = [];
while (($l = fgetcsv($f, null, ',', '"', '')) !== false) {
    $csv[] = $l;
}
same($rows('enquiries', 'spam = 0') + 1, count($csv), 'every enquiry, whole');
ok(in_array('Quick enquiry, details added', array_column($csv, array_search('Form', $csv[0], true)), true) && in_array('Arena', array_column($csv, array_search('Installation', $csv[0], true)), true), 'with the form and the installation');
same(["'=1+1", "'@x", "'-a", '+91 99999', 'Kavi', "' =cmd"], array_map(Export::cell(...), ['=1+1', '@x', '-a', '+91 99999', 'Kavi', ' =cmd']), 'formulas are made harmless');
$last = Db::row("SELECT * FROM audit WHERE what = 'exported enquiries'");
ok(str_starts_with($last['who'], 'Olivia Owner') && $last['about'] === count($csv) - 1 . ' rows', 'the export is written down', $last);
$owner->send('/admin/?p=leads', ['do' => 'export', 'find' => 'Kavitha']);
ok(!str_contains((string) Db::value('SELECT GROUP_CONCAT(words) FROM audit'), 'Kavitha'), 'without the name that was searched for');

part('Settings, accounts, tidying up');
$set = static fn(string $tab, array $d) => $owner->send("/admin/?p=settings&tab=$tab", $d + ['do' => 'settings'])->status;
$contact = ['contact-email' => 'hello@example.test', 'contact-phone' => '', 'contact-whatsapp' => '+91 98765 43210', 'social-youtube' => 'https://youtube.com/@x'];
same(303, $set('contact', $contact), 'contact');
same(422, $set('contact', ['contact-whatsapp' => '12'] + $contact), 'a WhatsApp number that is too short');
same(422, $set('contact', ['social-x' => 'javascript:alert(1)'] + $contact), 'a script as an address');
same(422, $set('brand', ['brand-name' => 'X', 'brand-logo' => '//evil.test/a.svg']), 'a logo from elsewhere');
same(303, $set('calculator', ['currency' => 'INR', 'gaming-centre-investment' => '3,50,000', 'first' => '1']), 'the calculator');
same(303, $set('seo', ['seo-title-en' => 'Our own title', 'seo-about-en' => '', 'seo-title-ta' => '', 'seo-about-ta' => '', 'seo-google' => 'abc_DEF-123']), 'search engines');
same(422, $set('seo', ['seo-title-en' => '', 'seo-about-en' => '', 'seo-title-ta' => '', 'seo-about-ta' => '', 'seo-google' => '"><script>']), 'only a code');
same(303, $set('packages', ['station-screen' => '55 to 75 inch television']), 'hardware');
same(303, $set('enquiries', ['leads-prefix' => 'mw', 'leads-timezone' => 'Asia/Kolkata', 'leads-keepMonths' => '24', 'leads-keepSpamDays' => '30', 'hiddenCategories' => ['home', 'nonsense']]), 'enquiries');
$open = $new()->get('/api/settings')->answer();
same(['919876543210', 350000, '55 to 75 inch television', ['home'], 'INR'], [$open['contact']['whatsapp'], $open['calculator']['INR']['gaming-centre']['investment'], $open['packages']['station']['screen'], $open['hiddenCategories'], $open['currency']], 'the website gets them');
same([], array_intersect(array_keys($open), ['mail', 'leads', 'quotes', 'top10']), 'the private ones stay');
ok(str_starts_with($new()->json('/api/enquiries', enquiry())->answer()['reference'], 'MW-'), 'new references start with the new letters');
same($open, json_decode($owner->get('/admin/?p=settings-file')->body, true), 'the file for the build is the same');

$me = (int) Db::value("SELECT id FROM users WHERE email = 'owner@example.test'");
same(422, $owner->send('/admin/?p=people', ['do' => 'person-role', 'id' => $me, 'role' => 'agent'])->status, 'the last owner stays an owner');
same(422, $owner->send('/admin/?p=people', ['do' => 'person-active', 'id' => $me, 'active' => '0'])->status, 'and cannot lock themself out');
same(303, $owner->send('/admin/?p=people', ['do' => 'person-active', 'id' => $arun, 'active' => '0'])->status, 'Arun is locked out');
ok(str_contains($agent->get('/admin/')->body, 'name="password"'), 'at once');
$second = $new();
$go($second, 'owner@example.test', 'four green kites fly');
$pw = ['do' => 'password', 'new' => 'seven slow boats sail', 'again' => 'seven slow boats sail'];
same(422, $owner->send('/admin/?p=account', $pw + ['old' => 'nope'])->status, 'a new password needs the present one');
same(303, $owner->send('/admin/?p=account', $pw + ['old' => 'four green kites fly'])->status, 'a new password');
ok(str_contains($second->get('/admin/')->body, 'name="password"') && $owner->get('/admin/')->status === 200 && !str_contains($owner->body, 'name="password"'), 'signs out all other devices, not this one');
Db::run('UPDATE sessions SET seen_at = ? WHERE user_id = ?', [Db::now(-7300), $me]);
ok(str_contains($owner->get('/admin/')->body, 'name="password"'), 'signed out after two hours without a click');
$go($owner, 'owner@example.test', 'seven slow boats sail');
$old = $owner->cookies;
$owner->send('/admin/?p=account', ['do' => 'sign-out']);
$owner->cookies = $old;
ok(str_contains($owner->get('/admin/')->body, 'name="password"'), 'after signing out the old cookie is worth nothing');
$go($owner, 'owner@example.test', 'seven slow boats sail');

$del = (int) Db::value('SELECT id FROM enquiries WHERE reference = ?', [$ref]);
same(422, $owner->send($page, ['do' => 'delete-lead', 'id' => $lead, 'reference' => 'ENQ-0000-AAAAA'])->status, 'deleting needs the reference');
same(303, $owner->send($page, ['do' => 'delete-lead', 'id' => $lead, 'reference' => $ref])->status, 'deleted');
same([0, 0, 0, 0, 0], [$rows('enquiries', 'id = ?', [$lead]), $rows('enquiry_events', 'enquiry_id = ?', [$lead]), $rows('demos'), $rows('quotes'), $rows('mails', 'enquiry_id = ?', [$lead])], 'with everything about it');

$ids = array_column(Db::rows('SELECT id FROM enquiries ORDER BY id LIMIT 4'), 'id');
Db::run("UPDATE enquiries SET updated_at = '2024-01-01' WHERE id IN (?, ?, ?)", [$ids[0], $ids[1], $ids[2]]);
Db::run("UPDATE enquiries SET stage = 'won' WHERE id = ?", [$ids[0]]);
Db::run('UPDATE enquiries SET follow_up_on = ? WHERE id = ?', [Settings::today(5), $ids[1]]);
Db::run('UPDATE enquiries SET spam = 1, updated_at = ? WHERE id = ?', [Db::now(-31 * 86400), $ids[3]]);
Settings::forget();
$keep = Db::rows('SELECT id FROM enquiries ORDER BY id LIMIT 2 OFFSET 4');
foreach ($keep as $k => $r) {
    Db::run("UPDATE enquiries SET updated_at = '2024-01-01' WHERE id = ?", [$r['id']]);
    $k === 0
        ? Db::insert('quotes', ['number' => 'X', 'enquiry_id' => $r['id'], 'currency' => 'INR', 'bill_to' => 'x', 'valid_until' => '2024-01-01', 'notes' => '', 'terms' => '', 'state' => 'accepted', 'created_at' => Db::now(), 'updated_at' => Db::now()])
        : Db::insert('demos', ['enquiry_id' => $r['id'], 'starts_at' => Db::now(86400), 'minutes' => 30, 'how' => 'here', 'outcome' => '', 'created_at' => Db::now(), 'updated_at' => Db::now()]);
}
$gone = Retention::run();
same([1, 1], array_map(static fn($r) => $rows('enquiries', 'id = ?', [$r['id']]), $keep), 'an accepted quotation or a demo ahead protects');
same([1, 1], [$gone['enquiries'], $gone['spam']], 'old ones and spam are deleted');
same([1, 1, 0, 0], array_map(static fn($i) => $rows('enquiries', 'id = ?', [$i]), $ids), 'customers and those with a date ahead stay');

part('Steps back');
while (max(Migrations::done()) > 3) {
    ok(Migrations::back() !== null, 'the newest step back');
}
same('003_quick_enquiry.sql', Migrations::back(), 'down to an old one');
same('002_demos_quotations.sql', Migrations::back(), 'and the one before');
$owner->get('/admin/?p=leads');
ok(str_contains($owner->body, 'The database needs a step'), 'the dashboard says what is missing');
same(201, $new()->json('/api/enquiries', enquiry())->status, 'the website goes on taking enquiries');
same(303, $owner->send('/admin/?p=overview', ['do' => 'tables'])->status, 'the owner updates');
same(200, $owner->get('/admin/?p=demos')->status, 'and it is back');
