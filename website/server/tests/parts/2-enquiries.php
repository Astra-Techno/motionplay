<?php
use Site\{Config, Db, Export, Limit, Migrations, Money, Nickname, Quotes, Retention, Settings, Stars};

part('Enquiries');
$p = $new();
$full = enquiry([
    'name' => "  Kavitha   ராணி ", 'company' => '<script>alert(1)</script> School', 'phone' => '+91 (99999) 00-001', 'contactBy' => 'whatsapp',
    'region' => 'Tamil Nadu', 'city' => 'Madurai', 'existing' => "Two halls\r\n\r\n\r\n\r\nand a yard", 'space' => '25_60', 'budget' => '2l_5l',
    'solution' => 'schools', 'timeline' => '1_3', 'message' => 'வணக்கம் 👋 க்ஷ', 'source' => 'google/cpc/schools', 'website' => '',
    'page' => '/ta/solutions/schools/?utm=1#form', 'lang' => 'ta', 'unknown' => ['x' => 1],
    'calculator' => ['model' => 'gaming-centre', 'currency' => 'INR', 'scenario' => 'expected', 'inputs' => ['investment' => 350000, 'price' => 100.5],
        'results' => ['monthlyRevenue' => 65000, 'annualRevenue' => 780000, 'monthlySurplus' => -200, 'annualSurplus' => -2400, 'breakEvenSessionsPerDay' => null, 'paybackMonths' => null]],
]);
$p->json('/api/enquiries', $full);
same(201, $p->status, 'a full enquiry');
$ref = $p->answer()['reference'] ?? '';
ok((bool) preg_match('/^ENQ-\d{4}-[2-9A-HJKMNP-Z]{5}$/', $ref), 'the reference looks as agreed', $ref);
$row = Db::row('SELECT * FROM enquiries WHERE reference = ?', [$ref]);
same('Kavitha ராணி', $row['name'], 'the name is tidied');
same('வணக்கம் 👋 க்ஷ', $row['message'], 'Tamil and emoji stay whole');
same("Two halls\n\nand a yard", $row['existing'], 'lines are tidied');
same('/ta/solutions/schools/', $row['page'], 'the page without ? and #');
same(null, json_decode($row['calculator'], true)['results']['paybackMonths'], 'no payback stays none');
same('new', $row['stage'], 'it starts as new');
$again = $new()->json('/api/enquiries', $full);
same([200, $ref], [$again->status, $again->answer()['reference'] ?? ''], 'the same key again: the same reference');
same(1, $rows('enquiries'), 'and no second row');

$at = enquiry();
$many = atOnce(array_map(static fn() => $new(), range(1, 8)), static fn(Person $x) => $x->handle('POST', '/api/enquiries', json_encode($at), ['Content-Type' => 'application/json']));
same(1, count(array_unique(array_map(static fn($x) => $x->answer()['reference'] ?? $x->body, $many))), 'the same form 8 times at the same moment: one reference', array_map(static fn($x) => $x->body, $many));
same(1, $rows('enquiries', 'request_key = ?', [$at['key']]), 'and one row');

$wrong = static function (array $with, array $fields, string $what) use ($new): void {
    $x = $new()->json('/api/enquiries', enquiry($with));
    same([422, $fields], [$x->status, $x->answer()['fields'] ?? null], $what);
};
$before = $rows('enquiries');
$wrong(['name' => ' '], ['name' => 'required'], 'no name');
$wrong(['email' => 'nobody'], ['email' => 'invalid'], 'a wrong e-mail');
$wrong(['email' => "a@example.test\r\nBcc: b@example.test"], ['email' => 'invalid'], 'an e-mail that tries to add a header');
$wrong(['email' => '', 'contactBy' => 'phone'], ['email' => 'required', 'phone' => 'required'], 'neither e-mail nor phone');
$wrong(['contactBy' => 'whatsapp'], ['phone' => 'required'], 'WhatsApp without a number');
$wrong(['phone' => '12345'], ['phone' => 'invalid'], 'a phone number that is too short');
$wrong(['phone' => '99999x00001'], ['phone' => 'invalid'], 'letters in a phone number');
$wrong(['category' => 'x', 'kind' => ['demo']], ['kind' => 'invalid', 'category' => 'invalid'], 'values that are not on the list');
$wrong(['country' => 'India'], ['country' => 'invalid'], 'a country that is no code');
$wrong(['consent' => 'true'], ['consent' => 'required'], 'consent has to be true, not a word');
$wrong(['message' => str_repeat('அ', 2001)], ['message' => 'too_long'], 'a message that is too long');
$wrong(['message' => ['a']], ['message' => 'invalid'], 'a list instead of a text');
$wrong(['seconds' => 'x'], ['seconds' => 'invalid'], 'seconds that are no number');
$wrong(['calculator' => ['model' => 'gaming-centre']], ['calculator' => 'invalid'], 'half a calculator');
$wrong(['calculator' => ['inputs' => ['price' => -5]] + $full['calculator']], ['calculator' => 'invalid'], 'a price below zero');
$wrong(['key' => 'abc'], ['key' => 'invalid'], 'a key that is no UUID');
same($before, $rows('enquiries'), 'none of these is kept');
same(201, $new()->json('/api/enquiries', enquiry(['message' => str_repeat('அ', 2000)]))->status, 'the longest message fits');

$filled = enquiry(['website' => 'http://spam.test', 'email' => 'autofill@example.test']);
$trap = $new()->json('/api/enquiries', $filled);
$held = Db::row('SELECT * FROM enquiries WHERE reference = ?', [$trap->answer()['reference'] ?? '']);
same([201, 1, 'new'], [$trap->status, $held['spam'] ?? null, $held['stage'] ?? null], 'the hidden field filled in: kept in Spam under its own reference');
same(200, $new()->json('/api/enquiries', $filled)->status, 'and sent again it is still the same one');
same(201, $new()->json('/api/enquiries', enquiry(['seconds' => 1]))->status, 'faster than a person');
same([2, 0], [$rows('enquiries', 'spam = 1'), $rows('mails', 'enquiry_id IN (SELECT id FROM enquiries WHERE spam = 1)')], 'also in Spam, and nobody gets a mail');
$wrong(['website' => 'x', 'email' => 'nobody'], ['email' => 'invalid'], 'a person whose browser filled it in still hears what is wrong');

part('An answer that was lost');
$lostFirst = enquiry(['email' => 'wrogn@example.test', 'message' => 'One station']);
$lostRef = $new()->json('/api/enquiries', $lostFirst)->answer()['reference'];
$lostAgain = $new()->json('/api/enquiries', ['email' => 'right@example.test', 'message' => 'Two stations'] + $lostFirst);
$lostRow = Db::row('SELECT * FROM enquiries WHERE reference = ?', [$lostRef]);
same([200, $lostRef, 'right@example.test', 'Two stations'], [$lostAgain->status, $lostAgain->answer()['reference'], $lostRow['email'], $lostRow['message']], 'sent again with corrections: the corrections count');
ok(str_contains((string) Db::value("SELECT words FROM enquiry_events WHERE enquiry_id = ? AND kind = 'changed'", [$lostRow['id']]), 'wrogn@example.test'), 'and what stood there before is a note');
same(1, $rows('mails', "recipient = 'right@example.test'"), 'the confirmation goes to the right address');
$new()->json('/api/enquiries', ['email' => 'right@example.test', 'message' => 'Two stations'] + $lostFirst);
same([1, 1], [$rows('enquiry_events', "kind = 'changed' AND enquiry_id = " . (int) $lostRow['id']), $rows('mails', "recipient = 'right@example.test'")], 'a third time changes nothing');
same(422, $new()->json('/api/enquiries', ['email' => 'nobody'] + $lostFirst)->status, 'a wrong correction is told');

part('Attacks on the form');
same(415, $new()->ask('POST', '/api/enquiries', enquiry())->status, 'a plain form from elsewhere');
same(415, $new()->ask('POST', '/api/enquiries', json_encode(enquiry()), ['Content-Type' => 'text/plain'])->status, 'JSON sent as plain text');
same(403, $new()->json('/api/enquiries', enquiry(), ['Origin' => 'https://evil.test'])->status, 'another website');
same(403, $new()->json('/api/enquiries', enquiry(), ['Sec-Fetch-Site' => 'cross-site'])->status, 'another website, by the browser\'s own word');
same(201, $new()->json('/api/enquiries', enquiry(), ['Origin' => "http://127.0.0.1:$web", 'Sec-Fetch-Site' => 'same-origin'])->status, 'our own website');
same(405, $new()->get('/api/enquiries')->status, 'reading the enquiries is not possible');
same(400, $new()->ask('POST', '/api/enquiries', '[1,2]', ['Content-Type' => 'application/json'])->status, 'a list instead of an object');
same(400, $new()->ask('POST', '/api/enquiries', '{', ['Content-Type' => 'application/json'])->status, 'broken JSON');
same(413, $new()->json('/api/enquiries', enquiry(['message' => str_repeat('a', 30000)]))->status, 'too much at once');
same(404, $new()->get('/api/nothing')->status, 'an address that is not there');
same(201, $new()->json('/api/enquiries', enquiry(['name' => "Robert'); DROP TABLE enquiries;--"]))->status, 'SQL in a name');
same(1, $rows('enquiries', "name LIKE 'Robert\\'); DROP%'"), 'is only a name');

$one = $new();
$before = $rows('enquiries');
$done = atOnce(array_map(static fn() => new Person($one->address), range(1, 20)), static fn(Person $x) => $x->handle('POST', '/api/enquiries', json_encode(enquiry()), ['Content-Type' => 'application/json']));
$codes = array_count_values(array_map(static fn($x) => $x->status, $done));
ksort($codes);
same([201 => 12, 429 => 8], $codes, '20 at the same moment from one address: exactly 12 get in');
same($before + 12, $rows('enquiries'), 'and 12 are kept');
$late = array_values(array_filter($done, static fn($x) => $x->status === 429))[0];
ok($late->answer()['error'] === 'rate_limited' && $late->answer()['retryAfter'] > 0 && $late->answer()['retryAfter'] <= 600, 'it says when to come back', $late->body);
$six = new Person('2001:db8:1:2::1');
$six->json('/api/enquiries', enquiry());
same(2, Limit::count('enquiry', bin2hex(substr(inet_pton('2001:db8:1:2:ffff::9'), 0, 8)), 600), 'one IPv6 network counts as one');

part('Mail');
usleep(1500000);
$to = array_count_values(array_column($mails(), 'to'));
ok(($to['team@example.test'] ?? 0) > 0, 'the team is told', $to);
same(1, $to[$full['email']] ?? 0, 'the customer gets one confirmation');
$got = array_values(array_filter($mails(), static fn($m) => $m['to'] === $full['email']))[0];
[$head, $text] = explode("\r\n\r\n", $got['data'], 2);
$text = base64_decode($text);
ok(str_contains($text, $ref) && str_contains($text, 'வணக்கம்') && str_contains($text, 'Testbrand'), 'in their language, with reference and brand', $text);
ok(!str_contains($text, 'script') && !str_contains($text, 'Kavitha'), 'nothing in it that somebody typed', $text);
$got = array_values(array_filter($mails(), static fn($m) => $m['to'] === 'team@example.test' && str_contains(base64_decode(explode("\r\n\r\n", $m['data'], 2)[1]), $ref)))[0];
$text = base64_decode(explode("\r\n\r\n", $got['data'], 2)[1]);
ok(str_contains($text, 'Kavitha') && !str_contains($text, '99999') && !str_contains($text, $full['email']), 'the team mail has the name, not phone or e-mail', $text);
ok(str_contains($text, 'https://site.test/admin/?p=lead&id=' . $row['id']), 'and a link to the enquiry', $text);
$no = Db::row("SELECT * FROM mails WHERE recipient = 'refuse-me@example.test' ORDER BY id LIMIT 1");
same(['waiting', 1, 'The mail server said 550 (recipient)'], [$no['state'], $no['tries'], $no['problem']], 'a refused mail waits for another try, with the reason');
Db::run("UPDATE mails SET tries = 4, next_at = ? WHERE id = ?", [Db::now(-5), $no['id']]);
Site\Mails::sendDue(1);
same('failed', Db::value('SELECT state FROM mails WHERE id = ?', [$no['id']]), 'after the fifth try it stays failed');

$victim = 'victim@example.test';
foreach (range(1, 5) as $i) {
    $new()->json('/api/enquiries', enquiry(['email' => $victim]));
}
same(3, $rows('mails', 'recipient = ?', [$victim]), 'nobody can flood a stranger: 3 confirmations a day');
same(5, $rows('enquiries', 'email = ?', [$victim]), 'the enquiries are all kept');

// Whatever the last requests still send goes out first.
for ($i = 0; $i < 50 && $rows('mails', "state = 'sending' OR (state = 'waiting' AND next_at <= ?)", [Db::now()]) > 0; $i++) {
    usleep(100000);
}
$write(['setup_key' => '', 'mail' => ['how' => 'smtp', 'smtp' => ['host' => '127.0.0.1', 'port' => 9, 'security' => 'none']] + $config['mail']] + $config);
usleep(100000);
$x = $new()->json('/api/enquiries', enquiry(['email' => 'later@example.test']));
same(201, $x->status, 'with the mail server gone the enquiry is still kept');
usleep(500000);
same('waiting', Db::value("SELECT state FROM mails WHERE recipient = 'later@example.test'"), 'and its mail waits');
ok($rows('mails', "problem = 'No connection to the mail server'") === 1, 'one try is enough to see that the server is gone');
$write(['setup_key' => ''] + $config);
foreach (range(1, 6) as $i) {
    $new()->json('/api/enquiries', enquiry());
}
