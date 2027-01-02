<?php
declare(strict_types=1);

namespace Site\Desk;

use Site\{Admin, After, Audit, Db, Export, Limit, Refused, Settings, V1, View};

use const Site\HOUR;

/** What players write, the team's work on it, and what all of it says together. */
final class Feedback
{
    public const PAGES = ['feedback' => 'feedback', 'feedback-item' => 'feedback', 'feedback-figures' => 'feedback'];
    public const ACTIONS = ['feedback-work' => 'feedback', 'feedback-answer' => 'feedback', 'feedback-note' => 'feedback', 'feedback-export' => 'export'];
    public const SAID = ['feedback-work' => 'Saved.', 'feedback-answer' => 'Sent. They read it in the app.', 'feedback-note' => 'Note added. Only the team sees it.'];
    public const MENU = [['feedback', 'Feedback', 'star', 'feedback']];
    public const UNDER = ['feedback-item' => 'feedback', 'feedback-figures' => 'feedback'];
    /** The filters, as they stand in the address. */
    public const FILTERS = ['text', 'state', 'kind', 'category', 'game', 'device', 'version', 'rating', 'owner', 'answer'];
    private const PAGE = 50;
    private const MOST = 10000;

    /** @param array<string,mixed> $q @param array<string,mixed> $user @return array<string,mixed> */
    public static function data(string $p, array $q, array $user): array
    {
        $games = array_column(Db::rows('SELECT id, name FROM games ORDER BY name'), 'name', 'id');
        if ($p === 'feedback-figures') {
            $time = V1\Figures::time(['time' => $q['time'] ?? '30'] + $q);
            return ['time' => $time, 'games' => $games, 's' => V1\Feedback::sums($time['from'], $time['to'])];
        }
        if ($p === 'feedback-item') {
            $f = V1\Feedback::find($q['id'] ?? null);
            return ['f' => $f, 'words' => V1\Feedback::words((int) $f['id']), 'team' => V1\Feedback::team(), 'games' => $games, 'details' => json_decode($f['details'], true) ?: []];
        }
        $n = max(1, (int) (is_scalar($q['n'] ?? null) ? $q['n'] : 1));
        $filter = self::filter($q);
        return ['n' => $n, 'size' => self::PAGE, 'filter' => $filter, 'games' => $games, 'team' => V1\Feedback::team(),
            'versions' => array_column(Db::rows("SELECT DISTINCT app_version AS v FROM feedback WHERE app_version <> '' ORDER BY v DESC LIMIT 50"), 'v')] + V1\Feedback::page($filter, $n, self::PAGE);
    }

    /** @param array<string,mixed> $q @return array<string,string> */
    private static function filter(array $q): array
    {
        return array_filter(array_intersect_key($q, array_flip(self::FILTERS)), static fn(mixed $v): bool => is_string($v) && $v !== '');
    }

    /** @param array<string,mixed> $user @param array<string,mixed> $in @param array<string,mixed> $q */
    public static function run(string $do, array $user, array $in, array $q): void
    {
        if ($do === 'feedback-export') {
            self::export(self::filter($in), $user);
            return;
        }
        $id = (int) V1\Feedback::find($in['id'] ?? null)['id'];
        $words = is_string($in['words'] ?? null) ? $in['words'] : '';
        match ($do) {
            'feedback-work' => V1\Feedback::work($id, $in, $user),
            'feedback-answer' => V1\Feedback::write($id, $words, false, $user),
            'feedback-note' => V1\Feedback::write($id, $words, true, $user),
        };
        Admin::go('feedback-item', ['id' => $id, 'said' => $do]);
        if (V1\Router::$after) {
            After::answer();
        }
    }

    /** As a table file. Whose account it is stays out of it. @param array<string,string> $filter @param array<string,mixed> $user */
    private static function export(array $filter, array $user): void
    {
        Limit::hit('export', (string) $user['id'], 20, HOUR);
        [$where, $values] = V1\Feedback::filter($filter);
        $rows = Db::rows("SELECT f.*, u.name AS owner FROM feedback f LEFT JOIN users u ON u.id = f.owner_id WHERE $where ORDER BY f.id DESC LIMIT " . self::MOST, $values);
        $file = fopen('php://temp', 'r+');
        Export::put($file, ['Number', 'Received', 'Kind', 'Stars', 'About', 'Game', 'Words', 'State', 'Given to', 'Issue', 'Device', 'Version', 'Language', 'Wants an answer']);
        foreach ($rows as $r) {
            Export::put($file, [
                $r['id'], Settings::time($r['created_at'], $r['child'] ? 'Y-m-d' : 'Y-m-d H:i'), V1\Feedback::KINDS[$r['kind']] ?? $r['kind'], $r['rating'] ?? '', V1\Feedback::CATEGORIES[$r['category']] ?? $r['category'],
                $r['game_id'], $r['words'], V1\Feedback::STATES[$r['state']] ?? $r['state'], $r['owner'] ?? '', $r['issue'], $r['device_kind'], $r['app_version'], $r['lang'], $r['customer_id'] === null ? 'no' : 'yes',
            ]);
        }
        rewind($file);
        Audit::add($user, 'exported feedback', count($rows) . ' rows', implode(', ', array_keys(array_diff_key($filter, ['text' => 1]))));
        Admin::file('feedback-' . Settings::today() . '.csv', 'text/csv', "\u{FEFF}" . stream_get_contents($file));
    }

    /** "4 of 5 · Great" */
    public static function stars(mixed $rating): string
    {
        $names = \Site\Contract::file('feedback')['ratings'];
        return $rating === null ? '' : (int) $rating . ' of ' . count($names) . ' · ' . $names[(int) $rating - 1];
    }

    /** One of the lists of sums. @param list<array<string,mixed>> $rows @param callable(string):string $name */
    public static function table(string $what, array $rows, callable $name, string $filter): string
    {
        if ($rows === []) {
            return '<p class="none">No data yet.</p>';
        }
        $out = "<table class=\"list\"><thead><tr><th>$what</th><th class=\"n\">Messages</th><th class=\"n\">Ratings</th><th class=\"n\">Average</th><th class=\"n\">Poor or fair</th></tr></thead><tbody>";
        foreach ($rows as $r) {
            $words = View::h($name($r['part']));
            $link = $r['part'] === '' ? $words : '<a href="' . View::h(View::link('feedback', [$filter => $r['part']])) . "\">$words</a>";
            $out .= "<tr><td class=\"who\">$link</td><td class=\"n\" data-label=\"Messages\">{$r['n']}</td><td class=\"n\" data-label=\"Ratings\">{$r['rated']}</td>"
                . '<td class="n" data-label="Average">' . ($r['average'] === null ? 'too few' : number_format($r['average'], 1)) . "</td><td class=\"n\" data-label=\"Poor or fair\">{$r['low']}</td></tr>";
        }
        return "$out</tbody></table>";
    }
}
