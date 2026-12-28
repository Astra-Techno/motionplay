<?php
declare(strict_types=1);

namespace Site;

use PDOException;

/** The weekly challenge (website/CONTRACTS.md, 3). The server gives out rounds and counts itself. */
final class Top10
{
    private const HOWS = ['moves', 'taps'];
    private const LASTS = 600;

    /** @param array<string,mixed> $in */
    public static function round(array $in): string
    {
        $how = $in['how'] ?? null;
        if (($in['week'] ?? null) !== Stars::week() || !in_array($how, self::HOWS, true)) {
            throw new Refused(422, 'invalid', ['week' => 'invalid']);
        }
        Limit::hit('round', Request::network(), 120, HOUR);
        $text = implode('.', [bin2hex(random_bytes(16)), Stars::week(), $how, time()]);
        return $text . '.' . Config::sign('round', $text);
    }

    /**
     * @param array<string,mixed> $in
     * @return list<array{name:string,points:int}>
     */
    public static function enter(array $in): array
    {
        Limit::hit('top10', Request::network(), 60, HOUR);
        $parts = is_string($in['token'] ?? null) ? explode('.', $in['token']) : [];
        if (count($parts) !== 5 || !hash_equals(Config::sign('round', implode('.', array_slice($parts, 0, 4))), $parts[4])) {
            throw new Refused(422, 'token');
        }
        [$round, $week, $how, $given] = [$parts[0], (int) $parts[1], $parts[2], (int) $parts[3]];
        $age = time() - $given;
        if ($age < Stars::ROUND / 1000 || $age > self::LASTS) {
            throw new Refused(422, 'token');
        }
        // A bad name does not cost the round: they may choose another one.
        $name = Nickname::read($in['name'] ?? null) ?? throw new Refused(422, 'name');
        $points = Stars::count($week, $in['caught'] ?? null);
        try {
            Db::together(static function () use ($round, $given, $week, $how, $name, $points): void {
                Db::insert('top10_used', ['round' => $round, 'ends_at' => $given + self::LASTS]);
                if ($points > 0) {
                    // A name that was hidden stays hidden for the week, however often it plays.
                    $hidden = Settings::get('top10.check')
                        || Db::value('SELECT 1 FROM top10 WHERE week = ? AND name = ? AND hidden = 1 LIMIT 1', [$week, $name]) !== null;
                    Db::insert('top10', [
                        'week' => $week, 'how' => $how, 'name' => $name, 'points' => $points,
                        'hidden' => (int) $hidden, 'created_at' => Db::now(),
                    ]);
                }
            });
        } catch (PDOException $e) {
            throw Db::isTwice($e) ? new Refused(422, 'token') : $e;
        }
        return self::best($week, $how);
    }

    /** @return list<array{name:string,points:int}> */
    public static function best(mixed $week, mixed $how): array
    {
        $week = filter_var($week, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0, 'max_range' => Stars::week()]]);
        if ($week === false || !in_array($how, self::HOWS, true)) {
            throw new Refused(422, 'invalid', ['week' => 'invalid']);
        }
        // One place for each name: its best round.
        $rows = Db::rows(
            'SELECT MIN(name) AS name, MAX(points) AS points FROM top10 WHERE week = ? AND how = ? AND hidden = 0
             GROUP BY top10.name ORDER BY MAX(points) DESC, MIN(id) LIMIT 10',
            [$week, $how],
        );
        return array_map(static fn(array $r) => ['name' => $r['name'], 'points' => (int) $r['points']], $rows);
    }
}
