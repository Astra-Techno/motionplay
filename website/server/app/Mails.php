<?php
declare(strict_types=1);

namespace Site;

/** Mails wait in the database until they are gone. A failed one is tried again and stays visible. */
final class Mails
{
    /** Minutes to wait after each failure; after the last one it stays "failed". */
    private const AGAIN = [5, 30, 120, 720];

    /** @param array<string,mixed> $row the enquiry */
    public static function aboutEnquiry(int $id, string $reference, array $row, bool $customer): void
    {
        $brand = Settings::brand();
        $where = implode(', ', array_filter([$row['city'], $row['region'], $row['country']]));
        $quick = ($row['form'] ?? 'full') === 'quick';
        // Enough to know that it matters. Phone, mail and message stay in the dashboard.
        $words = implode("\n", [
            ($quick ? 'A quick enquiry' : 'A new enquiry') . " was sent on the $brand website.",
            '',
            "Reference: $reference",
            'About: ' . implode(', ', array_filter([Labels::about($row), Labels::solution($row['solution']), Labels::setup($row['setup'] ?? '')])),
            'From: ' . $row['name'] . ($row['company'] !== '' ? ', ' . $row['company'] : ''),
            'They are: ' . Labels::category($row['category']),
            "Place: $where",
            '',
            self::open($id),
        ]);
        foreach (Settings::get('mail.to') as $to) {
            self::add($id, 'team', $to, ($quick ? 'Quick enquiry' : 'New enquiry') . " $reference", $words);
        }
        if ($customer) {
            self::confirm($id, $reference, $row);
        }
    }

    /** Somebody may have read it already: the team hears that there is more. */
    public static function added(int $id, string $reference, string $name): void
    {
        foreach (Settings::get('mail.to') as $to) {
            self::add($id, 'team', $to, "More about enquiry $reference", implode("\n", [
                "$name added something to the enquiry $reference.", '', self::open($id),
            ]));
        }
    }

    private static function open(int $id): string
    {
        $domain = Settings::get('brand.domain');
        return $domain !== '' ? "Open it: https://$domain/admin/?p=lead&id=$id" : 'Open it in the dashboard.';
    }

    /** @param array<string,mixed> $row the enquiry; needs email and lang */
    public static function confirm(int $id, string $reference, array $row): void
    {
        $lang = isset(Settings::get('mail')[$row['lang']]) && $row['lang'] !== 'to' ? $row['lang'] : 'en';
        $fill = ['{brand}' => Settings::brand(), '{reference}' => $reference];
        self::add(
            $id,
            'customer',
            $row['email'],
            strtr(Settings::get("mail.$lang.subject"), $fill),
            strtr(Settings::get("mail.$lang.words"), $fill),
        );
    }

    /** @param string|null $html the designed version beside the plain one @param int|null $customer whose account it is about */
    public static function add(?int $enquiry, string $kind, string $to, string $subject, string $words, ?string $html = null, ?int $customer = null): int
    {
        $off = Config::get('mail.how', 'off') === 'off';
        // Only what is there: until the step of the tables is done, mails about enquiries go on as before.
        $more = array_filter(['html' => $html, 'customer_id' => $customer], static fn($v) => $v !== null);
        return Db::insert('mails', $more + [
            'enquiry_id' => $enquiry, 'kind' => $kind, 'recipient' => $to,
            'subject' => mb_substr(Text::line($subject), 0, 200), 'words' => $words,
            // What was written while mail is switched off does not go out all at once later.
            'state' => $off ? 'off' : 'waiting',
            'next_at' => Db::now(), 'created_at' => Db::now(),
        ]);
    }

    /** Sends what is due. Two of these at once never send the same mail. */
    public static function sendDue(int $most = 12): int
    {
        if (Config::get('mail.how', 'off') === 'off') {
            return 0;
        }
        $sent = 0;
        $due = Db::rows(
            "SELECT * FROM mails WHERE state IN ('waiting', 'sending') AND next_at <= ? ORDER BY next_at, id LIMIT " . $most,
            [Db::now()],
        );
        foreach ($due as $mail) {
            $mine = Db::run(
                "UPDATE mails SET state = 'sending', next_at = ?, tries = tries + 1 WHERE id = ? AND state = ? AND next_at = ? AND tries = ?",
                [Db::now(600), $mail['id'], $mail['state'], $mail['next_at'], $mail['tries']],
            )->rowCount();
            if ($mine !== 1) {
                continue;
            }
            try {
                Mailer::send($mail['recipient'], $mail['subject'], $mail['words'], $mail['kind'] !== 'team', $mail['html'] ?? null);
                Db::update('mails', $mail['id'], ['state' => 'sent', 'sent_at' => Db::now(), 'problem' => '']);
                $sent++;
            } catch (\Throwable $e) {
                Log::error($e);
                $wait = self::AGAIN[$mail['tries']] ?? null;
                Db::update('mails', $mail['id'], [
                    'state' => $wait === null ? 'failed' : 'waiting',
                    'next_at' => Db::now(($wait ?? 0) * 60),
                    'problem' => mb_substr($e instanceof MailProblem ? $e->getMessage() : 'It could not be sent', 0, 200),
                ]);
                if ($e instanceof MailProblem && $e->all) {
                    // The others keep their turn; nobody waits for the same silence again and again.
                    break;
                }
            }
        }
        return $sent;
    }

    public static function again(int $id): void
    {
        Db::run(
            "UPDATE mails SET state = 'waiting', tries = 0, next_at = ? WHERE id = ? AND state IN ('failed', 'off', 'waiting')",
            [Db::now(), $id],
        );
    }
}
