<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Db, Limit, Refused};

use const Site\{DAY, HOUR};

/**
 * How far each player got, and the rounds an account has played.
 *
 * A device plays on without the internet and sends later, so everything here can come late, twice or at
 * the same time from two devices: documents are joined (Join), rounds count once by their own number.
 * What somebody reached stays theirs: whether they may play a game at the moment is not asked here.
 */
final class Progress
{
    /** All games of one player at once. */
    private const MOST_BYTES = 400_000;
    private const MOST_ROUNDS = 50;
    private const LONGEST_ROUND = 4 * HOUR;
    private const OLDEST_ROUND = 90 * DAY;
    /** Clocks of devices go a little wrong. */
    private const AHEAD = 300;
    private const MOST_ACHIEVEMENTS = 200;

    /** @return list<array{0:string,1:string,2:callable}> */
    public static function routes(): array
    {
        return [
            ['GET', 'progress', self::get(...)],
            ['POST', 'progress/sync', self::sync(...)],
            ['GET', 'game-sessions', self::rounds(...)],
            ['POST', 'game-sessions', self::keep(...)],
        ];
    }

    /** @return array<string,mixed> */
    private static function get(): array
    {
        return self::shown((int) Players::need(Caller::customer(), $_GET['profile'] ?? null)['id']);
    }

    /**
     * Joins what the device has with what is here, and gives back the result. A document that will not do
     * is named under `refused`; the others are kept all the same.
     * @return array<string,mixed>
     */
    private static function sync(): array
    {
        $in = Caller::body(self::MOST_BYTES);
        $customer = Caller::customer();
        $me = self::code(Caller::installHash());
        Limit::hit('progress', (string) $customer['id'], 1200, HOUR);
        $player = (int) Players::need($customer, $in['profile'] ?? null)['id'];
        $games = self::games();
        [$docs, $refused] = [[], []];
        foreach (self::listOf($in, 'items', 100) as $one) {
            $game = is_array($one) && is_string($one['game'] ?? null) ? $one['game'] : '';
            $why = !isset($games[$game]) ? 'unknown_game' : Join::wrong($one['data'] ?? null);
            if ($why !== null) {
                $refused[] = ['game' => mb_substr($game, 0, 40), 'why' => $why];
                continue;
            }
            $docs[$game] = Join::docs($docs[$game] ?? [], self::coming($one['data'], $me));
        }
        $done = [];
        foreach (self::listOf($in, 'achievements', 500) as $one) {
            $game = is_array($one) && is_string($one['game'] ?? null) ? $one['game'] : '';
            $code = is_array($one) && is_string($one['code'] ?? null) ? $one['code'] : '';
            $at = is_array($one) ? Id::when($one['at'] ?? null) : null;
            if (!isset($games[$game]) || !preg_match('/^[a-z0-9][a-z0-9_-]{0,39}$/D', $code) || $at === null) {
                $refused[] = ['game' => mb_substr($game, 0, 40), 'why' => isset($games[$game]) ? 'invalid' : 'unknown_game'];
                continue;
            }
            $done["$game $code"] = [$game, $code, min($at, Db::now())];
        }
        $late = Usage::again(static fn(): array => Db::together(static function () use ($player, $docs, $done): array {
            // One device at a time for each player. The second one reads what the first has written.
            if (Db::row('SELECT id FROM players WHERE id = ? FOR UPDATE', [$player]) === null) {
                throw new Refused(404, 'not_found');
            }
            $late = [];
            foreach ($docs as $game => $doc) {
                // Without a lock of its own: on a row that is not there it would hold up other players.
                $old = Db::row('SELECT version, data FROM player_progress WHERE player_id = ? AND game_id = ?', [$player, $game]);
                $new = Join::json(Join::docs(json_decode($old['data'] ?? '{}', true), $doc));
                if (strlen($new) > Join::bytes()) {
                    $late[] = ['game' => $game, 'why' => 'too_long'];
                } elseif ($old === null) {
                    Db::insert('player_progress', ['player_id' => $player, 'game_id' => $game, 'version' => 1, 'data' => $new, 'updated_at' => Db::now()]);
                } elseif ($old['data'] !== $new) {
                    Db::run(
                        'UPDATE player_progress SET version = version + 1, data = ?, updated_at = ? WHERE player_id = ? AND game_id = ?',
                        [$new, Db::now(), $player, $game],
                    );
                }
            }
            foreach ($done as [$game, $code, $at]) {
                // The first time counts.
                Db::run(
                    'INSERT INTO player_achievements (player_id, game_id, code, unlocked_at) VALUES (?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE unlocked_at = LEAST(unlocked_at, VALUES(unlocked_at))',
                    [$player, $game, $code, $at],
                );
            }
            if (Db::value('SELECT 1 FROM player_achievements WHERE player_id = ? GROUP BY game_id HAVING COUNT(*) > ? LIMIT 1', [$player, self::MOST_ACHIEVEMENTS]) !== null) {
                throw new Refused(422, 'invalid', ['achievements' => 'too_long']);
            }
            return $late;
        }));
        $refused = [...$refused, ...$late];
        return self::shown($player) + ($refused === [] ? [] : ['refused' => $refused]);
    }

    /**
     * The installations of a count are known here by a one-way code, because their numbers are their own
     * affair: with one somebody could finish a sign-in that another device began. A device writes and
     * reads its own count under its own number (X-Install), and sees the others under their codes. It
     * cannot make another one's count smaller, because the higher reading stays.
     */
    private static function code(string $hash): string
    {
        return substr($hash, 0, 16);
    }

    /** @param array<string,mixed> $doc @return array<string,mixed> */
    private static function coming(array $doc, string $me): array
    {
        foreach ($doc['count'] ?? [] as $name => $of) {
            if (isset($of[Caller::$install])) {
                $own = $of[Caller::$install];
                unset($of[Caller::$install]);
                $of[$me] = max($own, $of[$me] ?? 0);
                $doc['count'][$name] = $of;
            }
        }
        // A clock that is far ahead would win over every other device for years.
        $soon = gmdate('Y-m-d H:i:s', time() + DAY);
        $doc['prefs'] = array_filter($doc['prefs'] ?? [], static fn(array $c): bool => Id::when($c['at']) <= $soon);
        return $doc;
    }

    /** @return array<string,mixed> */
    private static function shown(int $player): array
    {
        $me = Caller::$install === '' ? '' : self::code(Caller::installHash());
        $items = [];
        foreach (Db::rows('SELECT game_id, version, data, updated_at FROM player_progress WHERE player_id = ? ORDER BY game_id', [$player]) as $r) {
            $doc = json_decode($r['data'], true);
            foreach ($doc['count'] ?? [] as $name => $of) {
                if ($me !== '' && isset($of[$me])) {
                    $own = [Caller::$install => $of[$me]];
                    unset($of[$me]);
                    $doc['count'][$name] = $own + $of;
                }
            }
            $items[] = ['game' => $r['game_id'], 'version' => (int) $r['version'], 'data' => Join::shown($doc), 'updatedAt' => Id::time($r['updated_at'])];
        }
        return [
            'items' => $items,
            'achievements' => array_map(
                static fn(array $r): array => ['game' => $r['game_id'], 'code' => $r['code'], 'at' => Id::time($r['unlocked_at'])],
                Db::rows('SELECT game_id, code, unlocked_at FROM player_achievements WHERE player_id = ? ORDER BY game_id, code', [$player]),
            ),
        ];
    }

    /** @return array<string,mixed> */
    private static function keep(): array
    {
        $in = Caller::body(40_000);
        $customer = Caller::customer();
        $session = Sessions::need();
        Limit::hit('rounds', (string) $customer['id'], 600, HOUR);
        $games = self::games();
        $players = array_column(Db::rows('SELECT public_id, id, age_group FROM players WHERE customer_id = ?', [$customer['id']]), null, 'public_id');
        [$rows, $refused, $days] = [[], [], []];
        foreach (self::listOf($in, 'items', self::MOST_ROUNDS) as $one) {
            $one = is_array($one) ? $one : [];
            $why = self::wrong($one, $games, $players);
            if ($why !== null) {
                $refused[] = ['id' => is_string($one['id'] ?? null) ? mb_substr($one['id'], 0, 40) : '', 'why' => $why];
                continue;
            }
            $player = $players[$one['profile'] ?? ''] ?? null;
            $rows[] = [
                'event_id' => $one['id'], 'customer_id' => $customer['id'], 'player_id' => $player['id'] ?? null, 'device_id' => $session['device_id'],
                'game_id' => $one['game'], 'started_at' => Id::when($one['startedAt']), 'ended_at' => Id::when($one['endedAt']),
                'seconds' => $one['seconds'], 'score' => $one['score'] ?? null, 'result' => $one['result'],
                'difficulty' => $one['difficulty'] ?? '', 'received_at' => Db::now(),
            ];
            if (!in_array($player['age_group'] ?? '', Players::CHILDREN, true)) {
                $days[] = Usage::day(Id::when($one['startedAt']));
            }
        }
        // For the figures a clear yes is needed; the history itself is the customer's own.
        $count = (int) ($customer['analytics'] ?? 0) === 1 && Usage::on();
        $kept = Usage::again(static fn(): int => Db::together(static function () use ($rows, $days, $customer, $count): int {
            $kept = Usage::ignore('play_sessions', $rows);
            if ($count) {
                Usage::active('customer', Usage::customer((int) $customer['id']), $days);
            }
            return $kept;
        }));
        return ['kept' => $kept, 'twice' => count($rows) - $kept, 'refused' => $refused];
    }

    /**
     * What is wrong with a round, or null.
     * @param array<string,mixed> $r @param array<string,mixed> $games @param array<string,mixed> $players
     */
    private static function wrong(array $r, array $games, array $players): ?string
    {
        $from = Id::when($r['startedAt'] ?? null);
        $to = Id::when($r['endedAt'] ?? null);
        $length = $from === null || $to === null ? 0 : strtotime($to) - strtotime($from);
        $seconds = $r['seconds'] ?? null;
        return match (true) {
            array_diff_key($r, array_flip(['id', 'game', 'profile', 'startedAt', 'endedAt', 'seconds', 'score', 'result', 'difficulty'])) !== [] => 'field',
            !Id::is($r['id'] ?? null) => 'id',
            !is_string($r['game'] ?? null) || !isset($games[$r['game']]) => 'unknown_game',
            isset($r['profile']) && (!is_string($r['profile']) || !isset($players[$r['profile']])) => 'profile',
            $from === null || $to === null || $length < 0 || $to > Db::now(self::AHEAD) => 'time',
            $from < Db::now(-self::OLDEST_ROUND) => 'too_old',
            // Both ends are cut to the second, so a round may seem one second shorter than it was.
            !is_int($seconds) || $seconds < 0 || $seconds > $length + 1 || $seconds > self::LONGEST_ROUND => 'seconds',
            isset($r['score']) && (!is_int($r['score']) || abs($r['score']) > 1_000_000_000) => 'score',
            !in_array($r['result'] ?? null, ['completed', 'left'], true) => 'result',
            isset($r['difficulty']) && !in_array($r['difficulty'], Players::DIFFICULTIES, true) => 'difficulty',
            default => null,
        };
    }

    /** The customer's own history, the newest first. @return array<string,mixed> */
    private static function rounds(): array
    {
        $customer = Caller::customer();
        $number = static fn(string $k, int $other, int $most): int => min($most, max(1, (int) (ctype_digit((string) (is_scalar($_GET[$k] ?? null) ? $_GET[$k] : '')) ? $_GET[$k] : $other)));
        [$page, $per] = [$number('page', 1, 100_000), $number('per', 50, 100)];
        $rows = Db::rows(
            'SELECT s.*, p.public_id AS player FROM play_sessions s LEFT JOIN players p ON p.id = s.player_id
             WHERE s.customer_id = ? ORDER BY s.started_at DESC, s.id DESC LIMIT ' . $per . ' OFFSET ' . $per * ($page - 1),
            [$customer['id']],
        );
        return [
            'items' => array_map(static fn(array $r): array => [
                'id' => $r['event_id'], 'game' => $r['game_id'], 'profile' => $r['player'],
                'startedAt' => Id::time($r['started_at']), 'endedAt' => Id::time($r['ended_at']), 'seconds' => (int) $r['seconds'],
                'score' => $r['score'] === null ? null : (int) $r['score'], 'result' => $r['result'], 'difficulty' => $r['difficulty'] ?: null,
            ], $rows),
            'page' => $page, 'per' => $per,
            'total' => (int) Db::value('SELECT COUNT(*) FROM play_sessions WHERE customer_id = ?', [$customer['id']]),
        ];
    }

    /** Every game there is, also one that is switched off or retired. @return array<string,int> */
    public static function games(): array
    {
        return array_flip(array_column(Db::rows('SELECT id FROM games'), 'id'));
    }

    /** @param array<string,mixed> $in @return list<mixed> */
    private static function listOf(array $in, string $name, int $most): array
    {
        $list = $in[$name] ?? [];
        if (!is_array($list) || !array_is_list($list)) {
            throw new Refused(422, 'invalid', [$name => 'invalid']);
        }
        return count($list) <= $most ? $list : throw new Refused(422, 'invalid', [$name => 'too_long']);
    }
}
