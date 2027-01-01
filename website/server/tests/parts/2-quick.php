<?php
use Site\{Db, Labels, Limit, Mails, Migrations, Settings};

// In a room of its own: the other parts have names like $ref and $lead too.
(static function () use ($new, $rows, $full): void {
    /** What the short form sends. */
    $quick = static fn(array $with = []): array => $with + [
        'key' => uuid(), 'form' => 'quick', 'kind' => 'contact', 'name' => 'Quick Person', 'category' => 'mall', 'phone' => '98765 43210',
        'city' => 'Salem', 'country' => '', 'consent' => true, 'consentVersion' => '2026-12', 'lang' => 'en', 'page' => '/', 'seconds' => 20,
    ];
    $get = static fn(string $ref): array => Db::row('SELECT * FROM enquiries WHERE reference = ?', [$ref]) ?? [];
    $events = static fn(array $lead, string $kind): array => array_column(Db::rows('SELECT words FROM enquiry_events WHERE enquiry_id = ? AND kind = ? ORDER BY id', [$lead['id'], $kind]), 'words');
    $told = static fn(array $lead, string $kind): int => (int) Db::value('SELECT COUNT(*) FROM mails WHERE enquiry_id = ? AND kind = ?', [$lead['id'], $kind]);

    part('A version that waits for its step of the tables');
    // The newer steps lie on top of it.
    while (max(Migrations::done()) > 3) {
        ok(Migrations::back() !== null, 'a newer step can be taken back');
    }
    same('003_quick_enquiry.sql', Migrations::back(), 'the step can be taken back');
    $x = $new()->json('/api/enquiries', $quick(['setup' => 'mega']));
    same(201, $x->status, 'before the step a quick enquiry is still kept');
    ok(str_contains($events($get($x->answer()['reference']), 'created')[0], 'Mega'), 'with what the table has no room for in its history');
    same(201, $new()->json('/api/enquiries', enquiry())->status, 'and a detailed one too');
    same('003_quick_enquiry.sql', Migrations::run()[0] ?? '', 'then the step is run, and the newer ones after it');
    same('full', $get($x->answer()['reference'])['form'], 'older enquiries count as the detailed form');

    part('Quick enquiry');
    $first = $quick(['page' => '/hardware/', 'solution' => 'malls', 'setup' => 'arena', 'calculator' => $full['calculator'], 'source' => 'example.org']);
    $x = $new()->json('/api/enquiries', $first);
    $ref = $x->answer()['reference'] ?? '';
    $lead1 = $get($ref);
    same([201, 'quick', 'new', 0], [$x->status, $lead1['form'] ?? null, $lead1['stage'] ?? null, $lead1['spam'] ?? null], 'a name, a number, who they are and a city are enough');
    ok((bool) preg_match('/^ENQ-\d{4}-[2-9A-HJKMNP-Z]{5}$/', $ref), 'it gets a reference like any other', $ref);
    same(['/hardware/', 'malls', 'arena', 'example.org', 100.5], [$lead1['page'], $lead1['solution'], $lead1['setup'], $lead1['source'], json_decode($lead1['calculator'], true)['inputs']['price']], 'the page, industry, installation, source and calculation come along');
    same(['', ''], [$lead1['country'], $lead1['contact_by']], 'what was not asked is not guessed');
    ok(str_contains($events($lead1, 'created')[0], 'Quick enquiry') && str_contains($events($lead1, 'created')[0], 'Arena'), 'the history says how it came in', $events($lead1, 'created'));
    same([2, 0], [$told($lead1, 'team'), $told($lead1, 'customer')], 'the team is told; without an e-mail address nobody else is');
    ok(str_starts_with((string) Db::value("SELECT subject FROM mails WHERE enquiry_id = ? LIMIT 1", [$lead1['id']]), 'Quick enquiry ENQ-'), 'and sees in the subject that it is a quick one');
    $mailed = $get($new()->json('/api/enquiries', $quick(['phone' => '', 'email' => 'quick@example.test', 'city' => '', 'country' => 'DE', 'lang' => 'ta']))->answer()['reference']);
    same(['DE', '', 1], [$mailed['country'], $mailed['city'], $told($mailed, 'customer')], 'with an address and only a country: a confirmation goes out');

    $amiss = static function (array $with, array $fields, string $what) use ($new, $quick): void {
        $x = $new()->json('/api/enquiries', $quick($with));
        same([422, $fields], [$x->status, $x->answer()['fields'] ?? null], $what);
    };
    $before = $rows('enquiries');
    $amiss(['name' => ''], ['name' => 'required'], 'quick: no name');
    $amiss(['phone' => ''], ['email' => 'required', 'phone' => 'required'], 'quick: no way to answer');
    $amiss(['phone' => '123'], ['phone' => 'invalid'], 'quick: a number that is too short');
    $amiss(['phone' => '', 'email' => 'a@b'], ['email' => 'invalid'], 'quick: half an address');
    $amiss(['category' => ''], ['category' => 'required'], 'quick: not said who they are');
    $amiss(['city' => ' '], ['city' => 'required'], 'quick: neither city nor country');
    $amiss(['country' => 'Germany'], ['country' => 'invalid'], 'quick: a country that is no code');
    $amiss(['consent' => false], ['consent' => 'required'], 'quick: no consent');
    $amiss(['setup' => 'giant'], ['setup' => 'invalid'], 'quick: an installation that is not on the list');
    $amiss(['form' => 'short'], ['form' => 'invalid', 'contactBy' => 'required', 'country' => 'required'], 'a form that is not on the list');
    $amiss(['form' => 'full'], ['contactBy' => 'required', 'country' => 'required'], 'the detailed form still asks what it always asked');
    $amiss(['form' => null], ['contactBy' => 'required', 'country' => 'required'], 'and so does a sender that does not say which form it is');
    same($before, $rows('enquiries'), 'none of these is kept');
    $held = $get($new()->json('/api/enquiries', $quick(['seconds' => 1]))->answer()['reference']);
    same([1, 0], [$held['spam'], $told($held, 'team')], 'quick, but faster than a person: in Spam, nobody is told');

    $x = $new()->json('/api/enquiries', $first);
    same([200, $ref, 1], [$x->status, $x->answer()['reference'], $rows('enquiries', 'request_key = ?', [$first['key']])], 'the same quick enquiry again: the same reference, one row');
    $lost = $quick(['solution' => 'malls']);
    $lostRef = $new()->json('/api/enquiries', $lost)->answer()['reference'];
    $new()->json('/api/enquiries', ['phone' => '', 'email' => 'instead@example.test', 'solution' => ''] + $lost);
    $lost = $get($lostRef);
    same(['', 'instead@example.test', 'malls', 'quick', 1], [$lost['phone'], $lost['email'], $lost['solution'], $lost['form'], $told($lost, 'customer')], 'sent again with an address in place of a wrong number: the correction counts, and is confirmed');
    ok(str_contains($events($lost, 'changed')[0] ?? '', '98765 43210'), 'the number is a note');
    $same = $quick();
    $many = atOnce(array_map(static fn() => $new(), range(1, 8)), static fn(Person $p) => $p->handle('POST', '/api/enquiries', json_encode($same), ['Content-Type' => 'application/json']));
    same([1, 1], [count(array_unique(array_map(static fn($p) => $p->answer()['reference'] ?? $p->body, $many))), $rows('enquiries', 'request_key = ?', [$same['key']])], '8 times at the same moment: one reference, one row');
    $one = $new();
    $done = atOnce(array_map(static fn() => new Person($one->address), range(1, 16)), static fn(Person $p) => $p->handle('POST', '/api/enquiries', json_encode($quick()), ['Content-Type' => 'application/json']));
    same(12, count(array_filter($done, static fn($p) => $p->status === 201)), '16 at the same moment from one address: exactly 12 get in');
    same(403, $new()->json('/api/enquiries', $quick(), ['Origin' => 'https://evil.test'])->status, 'another website cannot send one');

    part('Details added to a quick enquiry');
    // The detailed form sends all it has, with the same key.
    $more = ['form' => 'full', 'kind' => 'quote', 'contactBy' => 'phone', 'country' => 'IN', 'space' => '25_60', 'budget' => '2l_5l', 'message' => 'Two stations near the food court',
        'page' => '/contact/', 'calculator' => null] + $first;
    $x = $new()->json('/api/enquiries', $more);
    $lead2 = $get($ref);
    same([200, $ref, $lead1['id']], [$x->status, $x->answer()['reference'], $lead2['id']], 'they go to the same enquiry under the same reference');
    same(['added', 'quote', 'phone', 'IN', '25_60', '2l_5l', 'Two stations near the food court'], array_map(static fn($k) => $lead2[$k], ['form', 'kind', 'contact_by', 'country', 'space', 'budget', 'message']), 'and are kept there');
    same(['/hardware/', 'arena', 100.5], [$lead2['page'], $lead2['setup'], json_decode($lead2['calculator'], true)['inputs']['price']], 'the page it began on, the installation and the calculation stay');
    $note = $events($lead2, 'added')[0] ?? '';
    ok(str_contains($note, 'They added details') && str_contains($note, 'space') && str_contains($note, 'budget') && str_contains($note, 'about: Question'), 'the history says what was added and what was changed', $note);
    same(4, $told($lead2, 'team'), 'the team hears once more');
    $new()->json('/api/enquiries', $more);
    same([1, 4], [count($events($lead2, 'added')), $told($lead2, 'team')], 'the same details again change nothing');
    $new()->json('/api/enquiries', $first);
    same(['added', 'quote', '25_60'], array_map(static fn($k) => $get($ref)[$k], ['form', 'kind', 'space']), 'a late copy of the quick form takes nothing away');
    $both = array_map(static fn($s) => ['message' => "Say $s"] + ['key' => $same['key']] + $more, range(1, 4));
    $at = 0;
    $sent = atOnce(array_map(static fn() => $new(), $both), static function (Person $p) use ($both, &$at) {
        return $p->handle('POST', '/api/enquiries', json_encode($both[$at++]), ['Content-Type' => 'application/json']);
    });
    $lead3 = $get($many[0]->answer()['reference']);
    same([[200, 200, 200, 200], 1, 1], [array_map(static fn($p) => $p->status, $sent), $rows('enquiries', 'request_key = ?', [$same['key']]), count($events($lead3, 'added'))], 'four different additions at the same moment: one enquiry, details added once');
    $all = implode("\n", [$lead3['message'], ...$events($lead3, 'changed'), ...$events($lead3, 'added')]);
    same(4, count(array_filter(range(1, 4), static fn($s) => str_contains($all, "Say $s"))), 'and none of the four texts is lost');
    $x = $new()->json('/api/enquiries', ['email' => 'nobody'] + $more);
    same([422, ['email' => 'invalid']], [$x->status, $x->answer()['fields'] ?? null], 'a wrong answer among the details is told');
    $new()->json('/api/enquiries', ['key' => $held['request_key'], 'phone' => '98765 43211'] + $more);
    same(0, $told($held, 'team'), 'something added to spam: still nobody is told');

    Db::run('UPDATE enquiries SET created_at = ? WHERE id = ?', [Db::now(-3 * Site\DAY), $lead2['id']]);
    $x = $new()->json('/api/enquiries', ['message' => 'Now three stations', 'timeline' => 'now'] + $more);
    $late = $get($ref);
    same([200, 'Two stations near the food court', 'now'], [$x->status, $late['message'], $late['timeline']], 'days later: what is there stays, what was empty is filled in');
    ok(str_contains($events($lead2, 'added')[1] ?? '', 'Now three stations'), 'and the new words are in the history, not lost', $events($lead2, 'added'));
})();
