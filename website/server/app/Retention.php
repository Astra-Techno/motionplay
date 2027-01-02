<?php
declare(strict_types=1);

namespace Site;

/** Nothing is kept longer than the privacy page says. Runs by itself, and by bin/tidy.php. It also tells the owners of errors. */
final class Retention
{
    /** Now and then, after an answer has gone out. */
    public static function sometimes(): void
    {
        if (random_int(1, 50) === 1) {
            self::run();
        }
    }

    /** @return array<string,int> what was deleted */
    public static function run(): array
    {
        Log::tell();
        $out = [];
        $months = (int) Settings::get('leads.keepMonths');
        if ($months > 0) {
            // Customers stay, and whoever accepted a quotation or has a demo ahead; everybody else goes when nothing has happened for that long.
            $out['enquiries'] = Db::run(
                "DELETE FROM enquiries WHERE spam = 0 AND stage <> 'won' AND updated_at < ? AND (follow_up_on IS NULL OR follow_up_on < ?)
                 AND NOT EXISTS (SELECT 1 FROM quotes q WHERE q.enquiry_id = enquiries.id AND q.state = 'accepted')
                 AND NOT EXISTS (SELECT 1 FROM demos d WHERE d.enquiry_id = enquiries.id AND d.state = 'planned' AND d.starts_at > ?)",
                [gmdate('Y-m-d H:i:s', strtotime("-$months months")), gmdate('Y-m-d'), Db::now()],
            )->rowCount();
        }
        $out['spam'] = Db::run(
            'DELETE FROM enquiries WHERE spam = 1 AND updated_at < ?',
            [Db::now(-DAY * max(1, (int) Settings::get('leads.keepSpamDays')))],
        )->rowCount();
        $out['top10'] = Db::run(
            'DELETE FROM top10 WHERE created_at < ?',
            [Db::now(-7 * DAY * max(1, (int) Settings::get('top10.keepWeeks')))],
        )->rowCount();
        $out['mails'] = Db::run("DELETE FROM mails WHERE state IN ('sent', 'off') AND created_at < ?", [Db::now(-90 * DAY)])->rowCount();
        $out['audit'] = Db::run('DELETE FROM audit WHERE created_at < ?', [gmdate('Y-m-d H:i:s', strtotime('-24 months'))])->rowCount();
        if (in_array(4, Migrations::done(), true)) {
            $out += self::accounts();
        }
        $out['copies'] = Deploy::tidy();
        Db::run('DELETE FROM limits WHERE ends_at < ?', [time()]);
        Db::run('DELETE FROM top10_used WHERE ends_at < ?', [time() - HOUR]);
        Db::run('DELETE FROM sessions WHERE ends_at < ?', [Db::now()]);
        Db::run('DELETE FROM user_links WHERE ends_at < ?', [Db::now()]);
        // Between uploading a new version and running its step of the tables these are not there yet.
        if (in_array(7, Migrations::done(), true)) {
            $out += V1\Usage::tidy();
        }
        if (in_array(8, Migrations::done(), true)) {
            $out['feedback'] = V1\Feedback::tidy();
        }
        return $out;
    }

    /** What is left over from signing in. Accounts themselves stay until somebody deletes them. @return array<string,int> */
    private static function accounts(): array
    {
        $gone = static fn(string $sql, array $v): int => Db::run("DELETE FROM $sql", $v)->rowCount();
        return [
            'codes' => $gone('customer_challenges WHERE expires_at < ?', [Db::now(-DAY)]),
            // A copied token that comes back within this time still ends the session it was taken from.
            'tokens' => $gone('customer_tokens WHERE dead_at < ?', [Db::now(-30 * DAY)]),
            // One after the other: each has its own index, and a list without one is locked from end to end.
            'signIns' => $gone('customer_sessions WHERE ended_at < ?', [Db::now(-90 * DAY)]) + $gone('customer_sessions WHERE ends_at < ?', [Db::now(-90 * DAY)]),
            'accountEvents' => $gone('customer_events WHERE created_at < ?', [gmdate('Y-m-d H:i:s', strtotime('-24 months'))]),
            // Also one that never got out: the privacy page says 90 days for all of them.
            'accountMails' => $gone("mails WHERE kind = 'account' AND created_at < ?", [Db::now(-90 * DAY)]),
            // These hold the address of somebody whose account is deleted. A week is for the mail server's sake.
            'goodbyes' => $gone("mails WHERE kind = 'goodbye' AND created_at < ?", [Db::now(-7 * DAY)]),
        ];
    }
}
