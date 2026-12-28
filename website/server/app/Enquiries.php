<?php
declare(strict_types=1);

namespace Site;

use PDOException;

/** Taking in an enquiry from the website (website/CONTRACTS.md, 1). */
final class Enquiries
{
    /** Without 0 O 1 I L, which are hard to tell apart on the phone. */
    private const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
    private const INPUTS = [
        'investment', 'stations', 'price', 'sessionsPerDay', 'eventsPerMonth', 'daysPerMonth', 'rental',
        'staff', 'venue', 'software', 'maintenance', 'marketing', 'other',
    ];
    private const RESULTS = [
        'monthlyRevenue', 'annualRevenue', 'monthlySurplus', 'annualSurplus', 'breakEvenSessionsPerDay',
        'paybackMonths',
    ];

    /**
     * @param array<string,mixed> $in
     * @return array{0:int,1:string} status and reference
     */
    public static function take(array $in): array
    {
        $key = strtolower(Text::line($in['key'] ?? ''));
        if (!preg_match('/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/', $key)) {
            throw new Refused(422, 'invalid', ['key' => $key === '' ? 'required' : 'invalid']);
        }
        $from = Request::network();
        if ($known = self::known($key)) {
            self::correct($key, $in, $from);
            return [200, $known];
        }
        Limit::hit('enquiry-try', $from, 60, 600);
        $row = self::check($in);
        // Most likely a robot. But a browser can fill in the hidden field for a real person, so it is
        // kept in Spam for a while, without any mail. The answer is the same as always.
        $trap = match (true) {
            Text::line($in['website'] ?? '') !== '' => 'Held as spam: the field that nobody sees was filled in.',
            $in['seconds'] < 3 => 'Held as spam: it was sent faster than a person can write.',
            default => null,
        };
        // Several people may stand at one stall and share its network.
        Limit::hit('enquiry', $from, 12, 600);
        Limit::hit('enquiry-day', $from, 60, DAY);

        // Somebody could type a stranger's address again and again: they get three mails a day.
        $write = $trap === null && $row['email'] !== '' && Settings::get('mail.customer')
            && Limit::count('enquiry-mail', mb_strtolower($row['email']), DAY) <= 3;

        for ($try = 1; ; $try++) {
            try {
                $reference = self::reference();
                Db::together(static function () use ($row, $key, $reference, $write, $trap): void {
                    $now = Db::now();
                    $id = Db::insert('enquiries', $row + [
                        'reference' => $reference, 'request_key' => $key, 'consent_at' => $now,
                        'created_at' => $now, 'updated_at' => $now, 'spam' => (int) ($trap !== null),
                    ]);
                    Leads::note($id, null, 'created', 'Sent on the website, page ' . $row['page']);
                    if ($trap === null) {
                        Mails::aboutEnquiry($id, $reference, $row, $write);
                    } else {
                        Leads::note($id, null, 'spam', $trap);
                    }
                });
                return [201, $reference];
            } catch (PDOException $e) {
                if (!Db::isTwice($e) || $try >= 6) {
                    throw $e;
                }
                // The same form twice at the same moment, or (one in millions) the same reference.
                if ($known = self::known($key)) {
                    return [200, $known];
                }
            }
        }
    }

    /**
     * The first answer was lost on its way, and before sending again they changed something: the
     * enquiry gets the new words, and what stood there before is kept as a note.
     *
     * @param array<string,mixed> $in
     */
    private static function correct(string $key, array $in, string $from): void
    {
        $old = Db::row('SELECT * FROM enquiries WHERE request_key = ?', [$key]);
        $row = self::check($in);
        // Where it was sent from is not what they wrote. The calculation is compared as it is read.
        unset($row['page'], $row['source'], $row['lang'], $row['consent_version']);
        $read = static fn(mixed $v, string $k): mixed => $k === 'calculator' && $v !== null ? json_decode((string) $v, true) : $v;
        $new = array_filter($row, static fn($v, $k) => $read($v, $k) != $read($old[$k], $k), ARRAY_FILTER_USE_BOTH);
        if ($old === null || $new === []) {
            return;
        }
        // Later than that it is no second try, and somebody may be at work on it.
        if (strtotime($old['created_at'] . ' UTC') < time() - DAY) {
            return;
        }
        Limit::hit('enquiry', $from, 12, 600);
        $before = [];
        foreach (array_keys($new) as $k) {
            if ($k !== 'calculator' && (string) $old[$k] !== '') {
                $before[] = "$k: " . mb_substr((string) $old[$k], 0, 300);
            }
        }
        $write = !$old['spam'] && ($new['email'] ?? '') !== '' && Settings::get('mail.customer')
            && Limit::count('enquiry-mail', mb_strtolower($new['email']), DAY) <= 3;
        Db::together(static function () use ($old, $new, $row, $before, $write): void {
            $set = implode(', ', array_map(static fn($k) => "$k = ?", array_keys($new)));
            Db::run("UPDATE enquiries SET $set WHERE id = ?", [...array_values($new), $old['id']]);
            Leads::note($old['id'], null, 'changed', trim("They corrected it while sending. Before that:\n" . implode("\n", $before)));
            if ($write) {
                Mails::confirm($old['id'], $old['reference'], $row + ['lang' => $old['lang']]);
            }
        });
    }

    private static function known(string $key): ?string
    {
        return Db::value('SELECT reference FROM enquiries WHERE request_key = ?', [$key]);
    }

    private static function reference(): string
    {
        $code = '';
        for ($i = 0; $i < 5; $i++) {
            $code .= self::LETTERS[random_int(0, strlen(self::LETTERS) - 1)];
        }
        return Settings::get('leads.prefix') . '-' . Settings::time(Db::now(), 'ym') . '-' . $code;
    }

    /**
     * @param array<string,mixed> $in
     * @return array<string,mixed> a row for the table
     */
    private static function check(array $in): array
    {
        $wrong = [];
        $text = static function (string $field, bool $needed = false, bool $lines = false) use ($in, &$wrong): string {
            $v = $lines ? Text::lines($in[$field] ?? '') : Text::line($in[$field] ?? '');
            if (isset($in[$field]) && !is_string($in[$field])) {
                $wrong[$field] = 'invalid';
            } elseif ($v === '' && $needed) {
                $wrong[$field] = 'required';
            } elseif (mb_strlen($v) > Contract::longest($field)) {
                $wrong[$field] = 'too_long';
            }
            return $v;
        };
        $one = static function (string $field, string $list, bool $needed = false) use ($in, &$wrong): string {
            $v = $in[$field] ?? '';
            if ($v === '' || $v === null) {
                if ($needed) {
                    $wrong[$field] = 'required';
                }
                return '';
            }
            if (!in_array($v, Contract::list($list), true)) {
                $wrong[$field] = 'invalid';
                return '';
            }
            return $v;
        };

        $row = [
            'kind' => $one('kind', 'kinds', true),
            'name' => $text('name', true),
            'company' => $text('company'),
            'category' => $one('category', 'categories', true),
            'email' => $text('email'),
            'phone' => $text('phone'),
            'country' => Text::line($in['country'] ?? ''),
            'region' => $text('region'),
            'city' => $text('city'),
            'existing' => $text('existing', lines: true),
            'space' => $one('space', 'spaces'),
            'budget' => $one('budget', 'budgets'),
            'solution' => $one('solution', 'solutions'),
            'timeline' => $one('timeline', 'timelines'),
            'message' => $text('message', lines: true),
            'contact_by' => $one('contactBy', 'contactBy', true),
            'consent_version' => Text::line($in['consentVersion'] ?? ''),
            'lang' => Text::line($in['lang'] ?? ''),
            'page' => (string) preg_replace('/[?#].*$/s', '', $text('page', true)),
            'source' => $text('source'),
            'calculator' => null,
        ];

        if ($row['email'] !== '' && !Text::isEmail($row['email'])) {
            $wrong['email'] ??= 'invalid';
        }
        $digits = strlen((string) preg_replace('/\D/', '', $row['phone']));
        if ($row['phone'] !== '' && (!preg_match('/^[\d\s+()-]+$/', $row['phone']) || $digits < 7 || $digits > 15)) {
            $wrong['phone'] ??= 'invalid';
        }
        if ($row['email'] === '' && $row['phone'] === '') {
            $wrong['email'] ??= 'required';
            $wrong['phone'] ??= 'required';
        } elseif ($row['contact_by'] === 'email' && $row['email'] === '') {
            $wrong['email'] ??= 'required';
        } elseif (in_array($row['contact_by'], ['phone', 'whatsapp'], true) && $row['phone'] === '') {
            $wrong['phone'] ??= 'required';
        }
        if (!preg_match('/^[A-Z]{2}$/', $row['country'])) {
            $wrong['country'] = $row['country'] === '' ? 'required' : 'invalid';
        }
        if (!preg_match('/^[a-z]{2}$/', $row['lang'])) {
            $wrong['lang'] = $row['lang'] === '' ? 'required' : 'invalid';
        }
        if (($in['consent'] ?? null) !== true) {
            $wrong['consent'] = 'required';
        }
        if (!preg_match('/^[\w.-]{1,20}$/', $row['consent_version'])) {
            $wrong['consentVersion'] = $row['consent_version'] === '' ? 'required' : 'invalid';
        }
        if (!is_int($in['seconds'] ?? null) && !is_float($in['seconds'] ?? null)) {
            $wrong['seconds'] = isset($in['seconds']) ? 'invalid' : 'required';
        }
        if (isset($in['calculator'])) {
            $kept = self::calculator($in['calculator']);
            if ($kept === null) {
                $wrong['calculator'] = 'invalid';
            } else {
                $row['calculator'] = json_encode($kept, JSON_THROW_ON_ERROR);
            }
        }
        if ($wrong !== []) {
            throw new Refused(422, 'invalid', $wrong);
        }
        return $row;
    }

    /** @return array<string,mixed>|null null when something in it is not what it should be */
    private static function calculator(mixed $c): ?array
    {
        if (!is_array($c)
            || !in_array($c['model'] ?? null, Contract::list('calculatorModels'), true)
            || !in_array($c['currency'] ?? null, Contract::list('currencies'), true)
            || !in_array($c['scenario'] ?? null, ['low', 'expected', 'high'], true)
            || !is_array($c['inputs'] ?? null) || !is_array($c['results'] ?? null)) {
            return null;
        }
        $number = static fn(mixed $v): bool => (is_int($v) || is_float($v)) && is_finite((float) $v) && abs($v) < 1e15;
        $out = ['model' => $c['model'], 'currency' => $c['currency'], 'scenario' => $c['scenario'], 'inputs' => [], 'results' => []];
        foreach (self::INPUTS as $name) {
            $v = $c['inputs'][$name] ?? 0;
            if (!$number($v) || $v < 0) {
                return null;
            }
            $out['inputs'][$name] = $v;
        }
        foreach (self::RESULTS as $name) {
            $v = $c['results'][$name] ?? null;
            $mayMiss = $name === 'breakEvenSessionsPerDay' || $name === 'paybackMonths';
            if ($v === null ? !$mayMiss : !$number($v)) {
                return null;
            }
            $out['results'][$name] = $v;
        }
        return $out;
    }
}
