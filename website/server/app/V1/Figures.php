<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Db, Leads, Settings};

/**
 * The figures of the dashboard. Each has one definition, in WHAT; the page shows it and the function of
 * the same name counts it.
 *
 * Accounts, players, devices and guest installations are four different things. They are never added up:
 * a family is one account with five players, and the same person can be there as a guest as well.
 *
 * null means: no data yet. That is not the same as 0. Days are days in the owner's time zone.
 */
final class Figures
{
    public const WHAT = [
        'registered' => ['Registered customers', 'Accounts that exist now. Deleted accounts are not in it, paused ones are.'],
        'newToday' => ['New today', 'Accounts that were opened today and still exist.'],
        'registrations' => ['New customers each day', 'Accounts opened on that day that still exist.'],
        'months' => ['New customers each month', 'Accounts opened in that month that still exist: the twelve months up to the end of the chosen time.'],
        'players' => ['Players in accounts', 'Names that customers made for their family or group, whether they play or not. Guests have none.'],
        'devices' => ['Active devices', 'Signed-in devices that were in touch with the server since the chosen time began. Only the last time is kept for each device, so this is known only for a time that lasts until today.'],
        'guests' => ['Guest installations', 'Installations and browsers without a sign-in, that agreed to figures and sent something in the chosen time. An app that is installed again counts as a new one.'],
        'day' => ['Active on the last day', 'Customers who sent a figure or a finished round on the last day of the chosen time. Only who agreed to figures; rounds of children do not count.'],
        'week' => ['Active in 7 days', 'The same for the 7 days up to that day. Each customer counts once.'],
        'month' => ['Active in 30 days', 'The same for the 30 days up to that day. Each customer counts once.'],
        'daily' => ['Active each day', 'Customers and guest installations that were active on that day. Two lines, because somebody can be both.'],
        'sessions' => ['Rounds started', 'Rounds that began on devices that agreed to figures, of customers, guests and children together.'],
        'duration' => ['Average length of a round', 'All seconds of rounds that ended, divided by their number. Only rounds whose length was sent.'],
        'completion' => ['Played to the end', 'Of the rounds that ended, how many were played to their end and not left before. A round that was cut off, by the power for example, is in neither.'],
        'games' => ['Most played games', 'Rounds started in each game.'],
        'returning' => ['Came back', 'Of the customers who were active in the chosen time, how many were active on a day after their very first one.'],
        'returningGuests' => ['Guests that came back', 'The same for guest installations.'],
        'retention' => ['Back after 1, 7 and 30 days', 'Of those who were first seen so many days before a day of the chosen time, how many were active again on exactly that day. Only days that are over count.'],
        'versions' => ['Versions of the app', 'The version that each one used last in the chosen time. A browser and a test build have none.'],
        'kinds' => ['Kinds of devices', 'The kind of device that each one used last in the chosen time.'],
        'camera' => ['Camera did not work', 'Of all tries to start the camera or the phone as camera, how many failed.'],
        'errors' => ['Errors each day', 'Errors that the app noticed itself and sent, on devices that agreed to figures.'],
    ];
    /** The longest time that can be chosen, in days. */
    public const LONGEST = 400;

    // Accounts: from the accounts themselves, whether anybody agreed to figures or not.

    public static function registered(): int
    {
        return (int) Db::value('SELECT COUNT(*) FROM customers');
    }

    public static function newToday(): int
    {
        return self::registrations(Settings::today(), Settings::today())[Settings::today()];
    }

    /** @return array<string,int> every day of it, also the empty ones */
    public static function registrations(string $from, string $to): array
    {
        $out = self::days($from, $to);
        foreach (self::opened($from, $to) as [$day, $n]) {
            $out[$day] += $n;
        }
        return $out;
    }

    /** @return array<string,int> month ("2027-01") => number */
    public static function months(string $to): array
    {
        $first = new \DateTimeImmutable(substr($to, 0, 7) . '-01');
        $out = [];
        for ($i = 11; $i >= 0; $i--) {
            $out[$first->modify("-$i months")->format('Y-m')] = 0;
        }
        foreach (self::opened(array_key_first($out) . '-01', $to) as [$day, $n]) {
            $out[substr($day, 0, 7)] += $n;
        }
        return $out;
    }

    /** @return list<array{0:string,1:int}> day, number */
    private static function opened(string $from, string $to): array
    {
        // By quarters of an hour: the borders of days in every time zone lie on them, and nobody has to
        // teach the database about time zones.
        return array_map(
            static fn(array $r): array => [Usage::day(gmdate('Y-m-d H:i:s', 900 * (int) $r['q'])), (int) $r['n']],
            Db::rows(
                'SELECT FLOOR(UNIX_TIMESTAMP(created_at) / 900) AS q, COUNT(*) AS n FROM customers WHERE created_at >= ? AND created_at < ? GROUP BY q',
                [Leads::utc($from), Leads::utc($to, 1)],
            ),
        );
    }

    public static function players(): int
    {
        return (int) Db::value('SELECT COUNT(*) FROM players');
    }

    public static function devices(string $from, string $to): ?int
    {
        return $to < Settings::today() ? null
            : (int) Db::value('SELECT COUNT(*) FROM customer_devices WHERE revoked_at IS NULL AND last_seen_at >= ?', [Leads::utc($from)]);
    }

    // Who was active: customers ("customer") and guest installations ("install"), always apart.

    public static function guests(string $from, string $to): ?int
    {
        return self::active('install', $from, $to);
    }

    public static function day(string $to): ?int
    {
        return self::active('customer', $to, $to);
    }

    public static function week(string $to): ?int
    {
        return self::active('customer', self::shift($to, -6), $to);
    }

    public static function month(string $to): ?int
    {
        return self::active('customer', self::shift($to, -29), $to);
    }

    private static function active(string $kind, string $from, string $to): ?int
    {
        return self::heardOf($from, $to) ? self::seen($kind, $from, $to)['of'] : null;
    }

    /**
     * How many different ones were there in this time, and how many of them on a day after their first.
     * @return array{of:int,back:int}
     */
    private static function seen(string $kind, string $from, string $to): array
    {
        return self::once("seen $kind $from $to", static function () use ($kind, $from, $to): array {
            // Left to itself the database reads every day of this kind, also for one week (SERVER_SPEED.md).
            $index = self::shift($from, 90) > $to ? 'USE INDEX (PRIMARY)' : '';
            $r = Db::row(
                "SELECT COUNT(DISTINCT who) AS n, COUNT(DISTINCT CASE WHEN day > first_day THEN who END) AS back FROM usage_active $index WHERE who_kind = ? AND day BETWEEN ? AND ?",
                [$kind, $from, $to],
            );
            return ['of' => (int) $r['n'], 'back' => (int) $r['back']];
        });
    }

    /** @var array<string,mixed>|null answers that one page needs more than once; null: nothing is kept */
    private static ?array $kept = null;

    /** @template T @param callable():T $work @return T */
    private static function once(string $name, callable $work): mixed
    {
        return self::$kept === null ? $work() : self::$kept[$name] ??= $work();
    }

    /** Was anybody active at all in this time, and are its lists still there? */
    private static function heardOf(string $from, string $to): bool
    {
        return $from >= Settings::today(-Usage::activeDays())
            && Db::value('SELECT 1 FROM usage_active WHERE day BETWEEN ? AND ? LIMIT 1', [$from, $to]) !== null;
    }

    /** @return array{customer:array<string,int>,install:array<string,int>}|null */
    public static function daily(string $from, string $to): ?array
    {
        $rows = self::sums('active', $from, $to);
        if ($rows === []) {
            return null;
        }
        $out = ['customer' => self::days($from, $to), 'install' => self::days($from, $to)];
        foreach ($rows as $r) {
            $out[$r['part']][$r['day']] = (int) $r['amount'];
        }
        return $out;
    }

    /** @return array{back:int,of:int}|null */
    public static function returning(string $from, string $to, string $kind = 'customer'): ?array
    {
        if (!self::heardOf($from, $to)) {
            return null;
        }
        $seen = self::seen($kind, $from, $to);
        return $seen['of'] === 0 ? null : $seen;
    }

    /** @return array{back:int,of:int}|null */
    public static function returningGuests(string $from, string $to): ?array
    {
        return self::returning($from, $to, 'install');
    }

    /** @return array{back:int,of:int}|null */
    public static function retention(string $kind, int $after, string $from, string $to): ?array
    {
        $to = min($to, Settings::today(-1));
        if ($from > $to || self::shift($from, -$after) < Settings::today(-Usage::activeDays())) {
            return null;
        }
        $first = [self::shift($from, -$after), self::shift($to, -$after)];
        $of = (int) Db::value('SELECT COUNT(*) FROM usage_active WHERE who_kind = ? AND day = first_day AND first_day BETWEEN ? AND ?', [$kind, ...$first]);
        return $of === 0 ? null : ['of' => $of, 'back' => (int) Db::value(
            'SELECT COUNT(*) FROM usage_active WHERE who_kind = ? AND first_day BETWEEN ? AND ? AND day = first_day + INTERVAL ? DAY',
            [$kind, ...$first, $after],
        )];
    }

    /** @return array<string,array<string,int>>|null version => [customer => n, install => n], the newest first */
    public static function versions(string $from, string $to): ?array
    {
        $out = self::last('app_version', $from, $to);
        $out === null || uksort($out, static fn(int|string $a, int|string $b): int => version_compare((string) $b, (string) $a));
        return $out;
    }

    /** @return array<string,array<string,int>>|null kind of device => [customer => n, install => n] */
    public static function kinds(string $from, string $to): ?array
    {
        $out = self::last('device_kind', $from, $to);
        $out === null || uasort($out, static fn(array $a, array $b): int => array_sum($b) <=> array_sum($a));
        return $out;
    }

    /** Each one's last row in this time. @return array<string,array<string,int>>|null */
    private static function last(string $column, string $from, string $to): ?array
    {
        if (!self::heardOf($from, $to)) {
            return null;
        }
        $out = [];
        // For versions and kinds together: this is the longest way of all.
        foreach (self::once("last $from $to", static fn(): array => Db::rows(
            'SELECT a.app_version, a.device_kind, a.who_kind, COUNT(*) AS n FROM usage_active a
             JOIN (SELECT who_kind, who, MAX(day) AS day FROM usage_active WHERE day BETWEEN ? AND ? GROUP BY who_kind, who) l
               ON l.who_kind = a.who_kind AND l.who = a.who AND l.day = a.day
             GROUP BY a.app_version, a.device_kind, a.who_kind ORDER BY a.app_version, a.device_kind',
            [$from, $to],
        )) as $r) {
            $out[$r[$column]] ??= ['customer' => 0, 'install' => 0];
            $out[$r[$column]][$r['who_kind']] += (int) $r['n'];
        }
        return $out;
    }

    // Rounds, camera and errors: from the sums of each day, which stay after the events are gone.

    public static function sessions(string $from, string $to): ?int
    {
        return self::heard($from, $to) ? self::total('started', $from, $to) : null;
    }

    /** In seconds. */
    public static function duration(string $from, string $to): ?float
    {
        $n = self::total('timed', $from, $to);
        return $n === 0 ? null : self::total('seconds', $from, $to) / $n;
    }

    /** @return array{done:int,of:int}|null */
    public static function completion(string $from, string $to): ?array
    {
        $done = self::total('completed', $from, $to);
        $of = $done + self::total('left', $from, $to);
        return $of === 0 ? null : ['done' => $done, 'of' => $of];
    }

    /** @return list<array{id:string,name:string,started:int,completed:int,left:int,seconds:?float}>|null the most played first */
    public static function games(string $from, string $to): ?array
    {
        if (!self::heard($from, $to)) {
            return null;
        }
        $n = [];
        foreach (['started', 'completed', 'left', 'timed', 'seconds'] as $metric) {
            $n[$metric] = self::byPart($metric, $from, $to);
        }
        $names = array_column(Db::rows('SELECT id, name FROM games'), 'name', 'id');
        $ids = array_keys($n['started'] + $n['completed'] + $n['left']);
        $out = array_map(static fn(string $id): array => [
            'id' => $id, 'name' => $names[$id] ?? $id, 'started' => $n['started'][$id] ?? 0, 'completed' => $n['completed'][$id] ?? 0,
            'left' => $n['left'][$id] ?? 0, 'seconds' => isset($n['timed'][$id]) ? ($n['seconds'][$id] ?? 0) / $n['timed'][$id] : null,
        ], array_map(strval(...), $ids));
        usort($out, static fn(array $a, array $b): int => $b['started'] <=> $a['started'] ?: strcmp($a['name'], $b['name']));
        return $out;
    }

    /** @return array{failed:int,of:int,why:array<string,int>}|null */
    public static function camera(string $from, string $to): ?array
    {
        $events = self::byPart('events', $from, $to);
        $failed = $events['camera_failed'] ?? 0;
        $of = $failed + ($events['camera_ok'] ?? 0);
        return $of === 0 ? null : ['failed' => $failed, 'of' => $of, 'why' => self::byPart('camera_why', $from, $to)];
    }

    /** @return array{days:array<string,int>,total:int,where:array<string,int>,codes:array<string,int>}|null */
    public static function errors(string $from, string $to): ?array
    {
        if (!self::heard($from, $to)) {
            return null;
        }
        $days = self::days($from, $to);
        foreach (self::sums('events', $from, $to, 'app_error') as $r) {
            $days[$r['day']] = (int) $r['amount'];
        }
        return [
            'days' => $days, 'total' => array_sum($days), 'where' => self::byPart('error_where', $from, $to),
            'codes' => array_slice(self::byPart('error_code', $from, $to), 0, 10, true),
        ];
    }

    /** Did any device send anything in this time? */
    private static function heard(string $from, string $to): bool
    {
        return Db::value("SELECT 1 FROM usage_days WHERE metric = 'events' AND day BETWEEN ? AND ? LIMIT 1", [$from, $to]) !== null;
    }

    private static function total(string $metric, string $from, string $to): int
    {
        return (int) Db::value('SELECT SUM(amount) FROM usage_days WHERE metric = ? AND day BETWEEN ? AND ?', [$metric, $from, $to]);
    }

    /** @return array<string,int> the biggest first */
    private static function byPart(string $metric, string $from, string $to): array
    {
        return array_map(intval(...), array_column(Db::rows(
            'SELECT part, SUM(amount) AS n FROM usage_days WHERE metric = ? AND day BETWEEN ? AND ? GROUP BY part ORDER BY n DESC, part',
            [$metric, $from, $to],
        ), 'n', 'part'));
    }

    /** @return list<array<string,mixed>> */
    private static function sums(string $metric, string $from, string $to, ?string $part = null): array
    {
        return Db::rows(
            'SELECT day, part, amount FROM usage_days WHERE metric = ? AND day BETWEEN ? AND ?' . ($part === null ? '' : ' AND part = ?'),
            [$metric, $from, $to, ...($part === null ? [] : [$part])],
        );
    }

    /** @return array<string,int> every day from the first to the last, with 0 */
    private static function days(string $from, string $to): array
    {
        $out = [];
        for ($d = $from; $d <= $to; $d = self::shift($d, 1)) {
            $out[$d] = 0;
        }
        return $out;
    }

    private static function shift(string $day, int $by): string
    {
        return (new \DateTimeImmutable($day))->modify("$by days")->format('Y-m-d');
    }

    /**
     * From a choice in the dashboard to its first and last day.
     * @param array<string,mixed> $q time, from, to
     * @return array{time:string,from:string,to:string,problem:?string}
     */
    public static function time(array $q): array
    {
        $today = Settings::today();
        $time = is_string($q['time'] ?? null) ? $q['time'] : '';
        $seven = ['time' => '7', 'from' => Settings::today(-6), 'to' => $today, 'problem' => null];
        switch ($time) {
            case 'today':
                return ['time' => $time, 'from' => $today, 'to' => $today, 'problem' => null];
            case 'yesterday':
                return ['time' => $time, 'from' => Settings::today(-1), 'to' => Settings::today(-1), 'problem' => null];
            case '30':
                return ['time' => $time, 'from' => Settings::today(-29), 'to' => $today, 'problem' => null];
            case 'own':
                $from = Leads::day($q['from'] ?? null);
                $to = Leads::day($q['to'] ?? null);
                $why = match (true) {
                    $from === null || $to === null => 'Choose both days.',
                    $from > $to => 'The first day is after the last one.',
                    $to > $today => 'The last day is not here yet.',
                    self::shift($from, self::LONGEST - 1) < $to => 'Choose at most ' . self::LONGEST . ' days.',
                    default => null,
                };
                return $why === null ? ['time' => 'own', 'from' => $from, 'to' => $to, 'problem' => null] : ['problem' => "$why Here are the last 7 days."] + $seven;
            default:
                return $seven;
        }
    }

    /** Everything at once, for the page and for GET /admin/analytics. @return array<string,mixed> */
    public static function all(string $from, string $to): array
    {
        // What came in since the last tidying up is added to the sums first.
        Usage::settle();
        self::$kept = [];
        try {
            return self::page($from, $to);
        } finally {
            self::$kept = null;
        }
    }

    /** @return array<string,mixed> */
    private static function page(string $from, string $to): array
    {
        $retention = [];
        foreach (['customer', 'install'] as $kind) {
            foreach ([1, 7, 30] as $after) {
                $retention[$kind][$after] = self::retention($kind, $after, $from, $to);
            }
        }
        return [
            'from' => $from, 'to' => $to, 'zone' => Settings::zone()->getName(), 'invented' => Settings::get('inventedData') === true,
            'registered' => self::registered(), 'newToday' => self::newToday(), 'registrations' => self::registrations($from, $to), 'months' => self::months($to),
            'players' => self::players(), 'devices' => self::devices($from, $to), 'guests' => self::guests($from, $to),
            'day' => self::day($to), 'week' => self::week($to), 'month' => self::month($to), 'daily' => self::daily($from, $to),
            'sessions' => self::sessions($from, $to), 'duration' => self::duration($from, $to), 'completion' => self::completion($from, $to), 'games' => self::games($from, $to),
            'returning' => self::returning($from, $to), 'returningGuests' => self::returningGuests($from, $to), 'retention' => $retention,
            'versions' => self::versions($from, $to), 'kinds' => self::kinds($from, $to), 'camera' => self::camera($from, $to), 'errors' => self::errors($from, $to),
        ];
    }
}
