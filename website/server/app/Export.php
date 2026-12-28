<?php
declare(strict_types=1);

namespace Site;

/** The list as a table file for Excel or Google Sheets. Each export is written down. */
final class Export
{
    private const MOST = 10000;

    /** @param array<string,mixed> $q the filter @param array<string,mixed> $user */
    public static function send(array $q, array $user): void
    {
        Limit::hit('export', (string) $user['id'], 20, HOUR);
        [$where, $values] = Leads::filter($q, $user);
        $rows = Db::rows(
            "SELECT e.*, u.name AS owner FROM enquiries e LEFT JOIN users u ON u.id = e.owner_id WHERE $where ORDER BY e.id DESC LIMIT " . self::MOST,
            $values,
        );
        $file = fopen('php://temp', 'r+');
        self::put($file, [
            'Reference', 'Received', 'Stage', 'Why lost', 'Given to', 'Follow up on', 'Form', 'About', 'Interested in', 'Installation', 'Name', 'Company',
            'They are', 'E-mail', 'Phone', 'Contact by', 'Country', 'State', 'City', 'Space', 'Budget', 'When', 'Present business',
            'Message', 'Source', 'Page', 'Language',
        ]);
        foreach ($rows as $r) {
            self::put($file, [
                $r['reference'], Settings::time($r['created_at'], 'Y-m-d H:i'), Labels::stage($r['stage']), $r['lost_reason'],
                $r['owner'] ?? '', $r['follow_up_on'] ?? '', Labels::form($r['form']), Labels::kind($r['kind']), Labels::solution($r['solution']), Labels::setup($r['setup']), $r['name'],
                $r['company'], Labels::category($r['category']), $r['email'], $r['phone'], Labels::contactBy($r['contact_by']),
                Labels::country($r['country']), $r['region'], $r['city'], Labels::space($r['space']), Labels::budget($r['budget']),
                Labels::timeline($r['timeline']), $r['existing'], $r['message'], $r['source'], $r['page'], $r['lang'],
            ]);
        }
        rewind($file);
        Audit::add($user, 'exported enquiries', count($rows) . ' rows', self::said($q));
        // The mark at the front tells Excel that it is UTF-8, or Tamil breaks.
        Admin::file('enquiries-' . Settings::today() . '.csv', 'text/csv', "\u{FEFF}" . stream_get_contents($file));
    }

    /** @param resource $file @param list<mixed> $cells */
    private static function put($file, array $cells): void
    {
        fputcsv($file, array_map(self::cell(...), $cells), ',', '"', '', "\r\n");
    }

    /** A cell that starts like a formula would be run by Excel: a mark in front makes it words. */
    public static function cell(mixed $v): string
    {
        $v = (string) $v;
        return preg_match('/^\s*[=+\-@\t\r]/', $v) && !preg_match('/^\+?[\d ()-]+$/', $v) ? "'$v" : $v;
    }

    /** Which filter it was, without what was searched for: that could be a person's name. @param array<string,mixed> $q */
    private static function said(array $q): string
    {
        $out = [];
        foreach (['stage', 'form', 'category', 'solution', 'setup', 'country', 'owner', 'from', 'to', 'due', 'show'] as $k) {
            if (($v = Text::line($q[$k] ?? '')) !== '') {
                $out[] = "$k $v";
            }
        }
        if (Text::line($q['find'] ?? '') !== '') {
            $out[] = 'with a search';
        }
        return $out === [] ? 'all' : implode(', ', $out);
    }
}
