<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Config, Contract, Db, Limit, Refused, Request, Settings};

use const Site\{DAY, HOUR};

/**
 * Figures about the use of the games, of devices whose people said yes
 * (docs/account-growth-platform/ANALYTICS_ARCHITECTURE.md).
 *
 * Only what website/contracts/usage.json lists is taken. Instead of a customer or an installation a
 * one-way code is kept; of a child's profile not even that, and only the day.
 */
final class Usage
{
    /** Days that raw events, and who was active on which day, are kept, unless config.php says otherwise. */
    private const KEEP = ['events' => 60, 'active' => 400];
    /** Events may come so many days late, and "back after 30 days" needs more than a month: no fewer. */
    private const LEAST = ['events' => 15, 'active' => 62];
    private const MOST = ['events' => 400, 'active' => 800];
    private const AHEAD = 300;

    /** @return list<array{0:string,1:string,2:callable}> */
    public static function routes(): array
    {
        return [['POST', 'analytics/batch', self::batch(...)]];
    }

    /** How many days single events are kept. */
    public static function rawDays(): int
    {
        return self::days('events');
    }

    /** How many days it is known who was active. */
    public static function activeDays(): int
    {
        return self::days('active');
    }

    private static function days(string $what): int
    {
        $days = Config::get("accounts.figuresDays.$what");
        // Something that is no number is a slip, and must not delete anything early.
        return is_int($days) ? min(self::MOST[$what], max(self::LEAST[$what], $days)) : self::KEEP[$what];
    }

    /** The team can switch all of it off for every app at once (remote settings). */
    public static function on(): bool
    {
        $now = json_decode((string) Db::value('SELECT value FROM app_config ORDER BY version DESC LIMIT 1'), true);
        return ($now['analytics_enabled'] ?? true) === true;
    }

    public static function customer(int $id): string
    {
        return Config::sign('usage-customer', (string) $id);
    }

    /** The day of a moment (UTC) where the owner lives. */
    public static function day(string $utc): string
    {
        return Settings::time($utc, 'Y-m-d');
    }

    /** @return array<string,mixed> */
    private static function batch(): array
    {
        $rules = Contract::file('usage');
        $in = Caller::body($rules['limits']['bytes']);
        $install = Caller::needInstall();
        if (!self::on()) {
            throw new Refused(403, 'analytics_off');
        }
        if (($in['consent'] ?? null) !== true) {
            throw new Refused(403, 'no_consent');
        }
        $session = Caller::session();
        if ($session === null && Caller::hasTokens()) {
            // Somebody is signed in, but the short token is over. Taken as a guest's, their "no" would be lost.
            throw new Refused(401, 'sign_in');
        }
        // A customer who was never asked has not said yes, whatever the device says.
        if ($session !== null && (int) Db::value('SELECT analytics FROM customers WHERE id = ?', [$session['customer_id']]) !== 1) {
            throw new Refused(403, 'no_consent');
        }
        Limit::hit('usage-install', Caller::installHash(), 120, HOUR);
        Limit::hit('usage-network', Request::network(), 1200, HOUR);
        $items = $in['items'] ?? null;
        if (!is_array($items) || !array_is_list($items)) {
            throw new Refused(422, 'invalid', ['items' => 'invalid']);
        }

        [$whoKind, $who] = $session === null
            ? ['install', Config::sign('usage-install', $install)]
            : ['customer', self::customer((int) $session['customer_id'])];
        $games = Progress::games();
        [$rows, $refused, $active] = [[], [], []];
        foreach ($items as $i => $one) {
            $one = is_array($one) ? $one : [];
            $why = $i >= $rules['limits']['batch'] ? 'too_many' : self::wrong($one, $rules, $games);
            if ($why !== null) {
                $refused[] = ['id' => is_string($one['id'] ?? null) ? mb_substr($one['id'], 0, 40) : '', 'why' => $why];
                continue;
            }
            $at = Id::when($one['at']);
            $day = self::day($at);
            $child = ($one['child'] ?? false) === true;
            $data = $one['data'] ?? [];
            if (isset($data['code'])) {
                $data['code'] = strtolower($data['code']);
            }
            $rows[] = [
                'event_id' => $one['id'], 'kind' => $one['type'], 'who_kind' => $child ? 'none' : $whoKind, 'who' => $child ? '' : $who,
                'game_id' => $one['game'] ?? '', 'device_kind' => Caller::$device, 'app_version' => $child ? '' : Caller::$version,
                'data' => (string) json_encode((object) $data), 'day' => $day,
                'occurred_at' => $child ? "$day 00:00:00" : substr($at, 0, 16) . ':00',
                'received_at' => $child ? gmdate('Y-m-d 00:00:00') : Db::now(),
            ];
            if (!$child) {
                $active[] = $day;
            }
        }
        $kept = self::again(static fn(): int => Db::together(static function () use ($rows, $active, $whoKind, $who): int {
            self::open(array_column($rows, 'day'));
            $kept = self::ignore('usage_events', $rows);
            self::active($whoKind, $who, $active);
            return $kept;
        }));
        return ['kept' => $kept, 'twice' => count($rows) - $kept, 'refused' => $refused];
    }

    /**
     * What is wrong with an event, or null. Whoever sent it can drop it then: it will not do later either.
     * @param array<string,mixed> $one @param array<string,mixed> $rules @param array<string,mixed> $games
     */
    private static function wrong(array $one, array $rules, array $games): ?string
    {
        $type = is_string($one['type'] ?? null) ? $rules['types'][$one['type']] ?? null : null;
        $at = Id::when($one['at'] ?? null);
        $data = $one['data'] ?? [];
        return match (true) {
            !Id::is($one['id'] ?? null) => 'id',
            array_diff_key($one, array_flip(['id', 'type', 'at', 'game', 'data', 'child'])) !== [] => 'field',
            $type === null => 'type',
            $at === null || $at > Db::now(self::AHEAD) => 'time',
            $at < Db::now(-DAY * $rules['limits']['oldestDays']) => 'too_old',
            isset($one['child']) && !is_bool($one['child']) => 'child',
            $type['game'] ? !is_string($one['game'] ?? null) || !isset($games[$one['game']]) : isset($one['game']) => 'game',
            !is_array($data) || !self::fits($data, $type['data']) => 'data',
            default => null,
        };
    }

    /** @param array<string,mixed> $data @param array<string,mixed> $may */
    public static function fits(array $data, array $may): bool
    {
        foreach ($data as $name => $v) {
            $rule = $may[$name] ?? null;
            $fine = match (true) {
                $rule === null => false,
                // A short name from our own code, never a sentence: it could hold something of a person.
                $rule === 'word' => is_string($v) && preg_match('/^[A-Za-z][A-Za-z0-9_.-]{0,39}$/D', $v) === 1,
                is_string($rule[0]) => in_array($v, $rule, true),
                default => (is_int($v) || is_float($v)) && $v >= $rule[0] && $v <= $rule[1],
            };
            if (!$fine) {
                return false;
            }
        }
        return true;
    }

    /**
     * Writes rows that may be there already and says how many were new.
     * @param list<array<string,mixed>> $rows all with the same columns
     */
    public static function ignore(string $table, array $rows): int
    {
        if ($rows === []) {
            return 0;
        }
        $names = array_keys($rows[0]);
        $one = '(' . implode(', ', array_fill(0, count($names), '?')) . ')';
        return Db::run(
            "INSERT IGNORE INTO $table (" . implode(', ', $names) . ') VALUES ' . implode(', ', array_fill(0, count($rows), $one)),
            array_merge(...array_map(array_values(...), $rows)),
        )->rowCount();
    }

    /**
     * Somebody was active on these days: one row for each day, each with the very first day.
     * @param list<string> $days
     */
    public static function active(string $kind, string $who, array $days): void
    {
        $days = array_values(array_unique($days));
        sort($days);
        if ($days === []) {
            return;
        }
        self::open($days);
        // Something from an earlier day can come later: then that one is the first day of all rows.
        $before = Db::value('SELECT MIN(first_day) FROM usage_active WHERE who_kind = ? AND who = ?', [$kind, $who]);
        $first = min($days[0], $before ?? $days[0]);
        foreach ($days as $day) {
            Db::run(
                "INSERT INTO usage_active (day, who_kind, who, first_day, device_kind, app_version) VALUES (?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE first_day = LEAST(first_day, VALUES(first_day)), device_kind = VALUES(device_kind),
                   app_version = IF(VALUES(app_version) = '', app_version, VALUES(app_version))",
                [$day, $kind, $who, $first, Caller::$device, Caller::$version],
            );
        }
        if ($before !== null && $first < $before) {
            Db::run('UPDATE usage_active SET first_day = ? WHERE who_kind = ? AND who = ? AND first_day > ?', [$first, $kind, $who, $first]);
        }
    }

    /** The sums of these days are no longer right. @param list<string> $days */
    private static function open(array $days): void
    {
        $days = array_values(array_unique($days));
        sort($days);
        self::ignore('usage_days', array_map(static fn(string $d): array => ['day' => $d, 'metric' => 'open', 'part' => '', 'amount' => 1], $days));
    }

    /**
     * Nothing points to this customer any more: after a "no" to figures, and before the account is deleted.
     * Their events stay as numbers without anybody behind them; the lists of who was active lose them.
     */
    public static function forget(int $customer): void
    {
        $who = self::customer($customer);
        Db::together(static function () use ($who): void {
            Db::run("UPDATE usage_events SET who = '', who_kind = 'none' WHERE who = ? AND who_kind = 'customer'", [$who]);
            // A row here says nothing but who was there on that day.
            Db::run("DELETE FROM usage_active WHERE who = ? AND who_kind = 'customer'", [$who]);
        });
    }

    /** Makes the sums of all days again for which something came in. */
    public static function settle(): int
    {
        // One at a time; whoever waited finds nothing left to do.
        Db::value("SELECT GET_LOCK(CONCAT(DATABASE(), '.usage'), 10)");
        try {
            $days = array_column(Db::rows("SELECT day FROM usage_days WHERE metric = 'open' ORDER BY day"), 'day');
            foreach ($days as $day) {
                self::sum($day);
            }
            return count($days);
        } finally {
            Db::run("DO RELEASE_LOCK(CONCAT(DATABASE(), '.usage'))");
        }
    }

    /**
     * Counts one day again from what is there; any number of times with the same result. A day whose
     * events are deleted already keeps the sums it has.
     *
     * The mark goes first: a request that is writing events for this day holds it, so this waits for
     * them, and one that comes later marks the day again. Reading itself locks nothing, so a busy evening
     * and this do not wait for each other.
     */
    public static function sum(string $day): void
    {
        self::again(static fn() => Db::run("DELETE FROM usage_days WHERE day = ? AND metric = 'open'", [$day]));
        try {
            $raw = $day >= Settings::today(-self::rawDays());
            $rows = $raw ? self::counted($day) : [];
            $active = $day >= Settings::today(-self::activeDays())
                ? Db::rows("SELECT 'active' AS metric, who_kind AS part, COUNT(*) AS amount FROM usage_active WHERE day = ? GROUP BY who_kind", [$day]) : null;
            self::again(static fn() => Db::together(static function () use ($day, $raw, $rows, $active): void {
                if ($raw) {
                    Db::run("DELETE FROM usage_days WHERE day = ? AND metric NOT IN ('active', 'open')", [$day]);
                }
                if ($active !== null) {
                    Db::run("DELETE FROM usage_days WHERE day = ? AND metric = 'active'", [$day]);
                }
                self::ignore('usage_days', array_map(static fn(array $r): array => ['day' => $day, 'metric' => $r['metric'], 'part' => $r['part'], 'amount' => (int) $r['amount']], [...$rows, ...($active ?? [])]));
            }));
        } catch (\Throwable $e) {
            self::open([$day]);
            throw $e;
        }
    }

    /** The sums of a day's events. @return list<array{metric:string,part:string,amount:mixed}> */
    private static function counted(string $day): array
    {
        $field = static fn(string $name): string => "JSON_UNQUOTE(JSON_EXTRACT(data, '$.$name'))";
        $ended = "kind IN ('game_completed', 'game_left') AND {$field('seconds')} IS NOT NULL";
        $out = [];
        foreach ([
            // Metric, what splits it, what is added up, which events.
            ['events', 'kind', 'COUNT(*)', '1 = 1'],
            ['started', 'game_id', 'COUNT(*)', "kind = 'game_started'"],
            ['completed', 'game_id', 'COUNT(*)', "kind = 'game_completed'"],
            ['left', 'game_id', 'COUNT(*)', "kind = 'game_left'"],
            // Started again on the same visit to the game.
            ['again', 'game_id', 'COUNT(*)', "kind = 'game_started' AND CAST({$field('nth')} AS UNSIGNED) > 1"],
            ['hard', "COALESCE({$field('difficulty')}, 'none')", 'COUNT(*)', "kind = 'game_started'"],
            ['exit', "COALESCE({$field('exit')}, 'unknown')", 'COUNT(*)', "kind = 'game_left'"],
            ['paused', 'game_id', "ROUND(SUM({$field('paused')}))", "kind IN ('game_completed', 'game_left') AND {$field('paused')} IS NOT NULL"],
            ['app_time', "COALESCE({$field('end')}, 'unknown')", 'COUNT(*)', "kind = 'app_session'"],
            ['app_seconds', "'active'", "ROUND(SUM({$field('active')}))", "kind = 'app_session'"],
            ['voice', "COALESCE({$field('result')}, 'unknown')", 'COUNT(*)', "kind = 'voice_used'"],
            ['voice_lang', "COALESCE({$field('lang')}, 'unknown')", 'COUNT(*)', "kind = 'voice_used'"],
            ['voice_said', "COALESCE({$field('command')}, 'none')", 'COUNT(*)', "kind = 'voice_used' AND {$field('command')} IS NOT NULL"],
            ['voice_ms', "'sum'", "ROUND(SUM({$field('ms')}))", "kind = 'voice_used' AND {$field('result')} = 'done' AND {$field('ms')} IS NOT NULL"],
            ['voice_timed', "'n'", 'COUNT(*)', "kind = 'voice_used' AND {$field('result')} = 'done' AND {$field('ms')} IS NOT NULL"],
            ['voice_on', "COALESCE({$field('to')}, 'unknown')", 'COUNT(*)', "kind = 'voice_switched'"],
            ['timed', 'game_id', 'COUNT(*)', $ended],
            ['seconds', 'game_id', "ROUND(SUM({$field('seconds')}))", $ended],
            ['camera_why', "COALESCE({$field('why')}, 'unknown')", 'COUNT(*)', "kind = 'camera_failed'"],
            ['error_where', "COALESCE({$field('where')}, 'page')", 'COUNT(*)', "kind = 'app_error'"],
            ['error_code', "COALESCE({$field('code')}, 'unknown')", 'COUNT(*)', "kind = 'app_error'"],
        ] as [$metric, $part, $amount, $which]) {
            // One day's list of errors has an end, whatever somebody sends.
            $out = [...$out, ...Db::rows("SELECT '$metric' AS metric, $part AS part, $amount AS amount FROM usage_events WHERE day = ? AND $which GROUP BY part ORDER BY amount DESC, part LIMIT 60", [$day])];
        }
        return $out;
    }

    /**
     * When two requests wait for each other, the database stops one of them. That one tries again.
     * @template T
     * @param callable():T $work all of it, from the beginning
     * @return T
     */
    public static function again(callable $work): mixed
    {
        for ($try = 1; ; $try++) {
            try {
                return $work();
            } catch (\PDOException $e) {
                if (($e->errorInfo[1] ?? 0) !== 1213 || $try === 4 || Db::pdo()->inTransaction()) {
                    throw $e;
                }
                usleep(random_int(5_000, 40_000) * $try);
            }
        }
    }

    /** Runs with the other tidying up (Retention). @return array<string,int> */
    public static function tidy(): array
    {
        // Also the last two days, in case something stopped in the middle.
        self::open([Settings::today(-1), Settings::today()]);
        self::settle();
        return [
            'usage' => Db::run('DELETE FROM usage_events WHERE day < ?', [Settings::today(-self::rawDays())])->rowCount(),
            'active' => Db::run('DELETE FROM usage_active WHERE day < ?', [Settings::today(-self::activeDays())])->rowCount(),
        ];
    }
}
