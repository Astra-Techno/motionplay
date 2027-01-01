<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Config, Db, Limit, Refused, Text};

use const Site\{DAY, HOUR};

/**
 * Staying signed in. A session holds a family of token pairs: a short access token, and a refresh
 * token that is exchanged for the next pair.
 *
 * - Only one-way codes of tokens are kept.
 * - One pair counts at a time. As soon as a device uses a new pair, all others of the family are dead.
 * - An old refresh token that comes back means one of three things:
 *   the answer with the new pair got lost on the way: nobody has used the new one, so the old one is not
 *   dead yet, and the device gets another pair, however late it comes;
 *   two windows of one browser asked at the same moment: the old one has been dead for a few seconds
 *   only, and there is another pair too;
 *   or two have the same token, the customer and a thief: then it has been dead for longer, and the whole
 *   session ends for both.
 *   So neither a bad connection nor a second window signs anybody out, and a copied token shows as soon
 *   as both have used it.
 */
final class Sessions
{
    /** Seconds; config.php may say otherwise under `accounts`. */
    private static function most(string $what): int
    {
        return max(1, (int) Config::get("accounts.$what", ['accessSeconds' => 900, 'webDays' => 30, 'appDays' => 90, 'longestDays' => 365, 'graceSeconds' => 20][$what]));
    }

    /** What died after this moment died only just now. */
    private static function justNow(): string
    {
        return Db::now(-self::most('graceSeconds'));
    }

    /**
     * Opens a session for this device and hands the tokens over in the caller's own way.
     * @return array<string,mixed> what belongs into the answer: `tokens` for the app, nothing for a browser
     */
    public static function open(int $customer, int $device): array
    {
        $client = Caller::$client === 'app' ? 'app' : 'web';
        $tokens = Db::together(static function () use ($customer, $device, $client): array {
            // Two sign-ins of one installation at once: one after the other, so that one session is left.
            Db::row('SELECT id FROM customer_devices WHERE id = ? FOR UPDATE', [$device]);
            // The same installation again: its earlier session is over.
            // By their own numbers: a change "for this device" would also hold the place where others write theirs.
            foreach (Db::rows('SELECT id FROM customer_sessions WHERE device_id = ? AND ended_at IS NULL', [$device]) as $old) {
                self::end((int) $old['id'], 'again');
            }
            $last = Db::now(DAY * self::most('longestDays'));
            $ends = min($last, Db::now(DAY * self::most("{$client}Days")));
            $session = Db::insert('customer_sessions', [
                'customer_id' => $customer, 'device_id' => $device, 'client' => $client,
                'created_at' => Db::now(), 'last_used_at' => Db::now(), 'ends_at' => $ends, 'last_end_at' => $last,
            ]);
            return self::pair($session, null, $ends);
        });
        return self::hand($tokens);
    }

    /** @param array<string,mixed> $tokens @return array<string,mixed> */
    private static function hand(array $tokens): array
    {
        if (Caller::$client === 'app') {
            return ['tokens' => $tokens];
        }
        Cookies::put($tokens);
        return [];
    }

    /** @return array{access:string,accessEndsIn:int,refresh:string,refreshEndsIn:int} */
    private static function pair(int $session, ?string $parent, string $ends): array
    {
        $left = max(1, strtotime("$ends UTC") - time());
        $access = min($left, self::most('accessSeconds'));
        [$one, $two] = [Text::token(), Text::token()];
        Db::insert('customer_tokens', [
            'refresh_hash' => hash('sha256', $two), 'access_hash' => hash('sha256', $one), 'session_id' => $session,
            'parent' => $parent, 'created_at' => Db::now(), 'access_ends_at' => Db::now($access),
        ]);
        return ['access' => $one, 'accessEndsIn' => $access, 'refresh' => $two, 'refreshEndsIn' => $left];
    }

    /** @return array<string,mixed>|null */
    public static function of(string $access): ?array
    {
        if ($access === '') {
            return null;
        }
        $row = Db::row(
            'SELECT s.id, s.customer_id, s.device_id, s.client, s.last_used_at, c.status, c.access_version, t.refresh_hash, t.proved_at, t.dead_at
             FROM customer_tokens t JOIN customer_sessions s ON s.id = t.session_id JOIN customers c ON c.id = s.customer_id
             WHERE t.access_hash = ? AND (t.dead_at IS NULL OR t.dead_at > ?) AND t.access_ends_at > ? AND s.ended_at IS NULL AND s.ends_at > ?',
            [hash('sha256', $access), self::justNow(), Db::now(), Db::now()],
        );
        if ($row === null || $row['client'] !== (Caller::$client === 'app' ? 'app' : 'web')) {
            return null;
        }
        if ($row['proved_at'] === null && $row['dead_at'] === null) {
            self::prove((int) $row['id'], $row['refresh_hash']);
        }
        if ($row['last_used_at'] < Db::now(-300)) {
            Db::run('UPDATE customer_sessions SET last_used_at = ? WHERE id = ?', [Db::now(), $row['id']]);
            Db::run("UPDATE customer_devices SET last_seen_at = ?, app_version = IF(? <> '', ?, app_version) WHERE id = ?", [Db::now(), Caller::$version, Caller::$version, $row['device_id']]);
        }
        return $row;
    }

    /** The device has this pair and uses it: every other one of the family is worth nothing from now on. */
    private static function prove(int $session, string $refreshHash): void
    {
        Db::together(static function () use ($session, $refreshHash): void {
            Db::row('SELECT id FROM customer_sessions WHERE id = ? FOR UPDATE', [$session]);
            // Of two pairs that are used for the first time at the same moment, one wins.
            $mine = Db::run(
                'UPDATE customer_tokens SET proved_at = ? WHERE refresh_hash = ? AND proved_at IS NULL AND dead_at IS NULL',
                [Db::now(), $refreshHash],
            )->rowCount();
            if ($mine === 1) {
                Db::run('UPDATE customer_tokens SET dead_at = ? WHERE session_id = ? AND refresh_hash <> ? AND dead_at IS NULL', [Db::now(), $session, $refreshHash]);
            }
        });
    }

    /**
     * Exchanges a refresh token for the next pair.
     * @return array<string,mixed> as `open`
     */
    public static function refresh(string $refresh): array
    {
        $hash = preg_match('/^[A-Za-z0-9_-]{43}$/D', $refresh) ? hash('sha256', $refresh) : '';
        // Looked up before the transaction: what is read in there first is what holds from then on, and
        // that has to be after the wait for the lock.
        $session = $hash === '' ? null : Db::value('SELECT session_id FROM customer_tokens WHERE refresh_hash = ?', [$hash]);
        if ($session !== null) {
            // Each exchange writes a row that stays for a month. A device needs four an hour.
            Limit::hit('refresh', (string) $session, 120, HOUR);
        }
        $out = $session === null ? 'gone' : Db::together(static fn(): array|string => self::exchange((int) $session, $hash));
        if (is_string($out)) {
            if (Caller::$client !== 'app') {
                Cookies::drop();
            }
            throw new Problem(401, 'signed_out', ['why' => $out]);
        }
        return self::hand($out);
    }

    /** @return array<string,mixed>|string the new pair, or why there is none */
    private static function exchange(int $session, string $hash): array|string
    {
        // One at a time for each session: of two exchanges at once, the second sees what the first did.
        $s = Db::row('SELECT * FROM customer_sessions WHERE id = ? FOR UPDATE', [$session]);
        $t = Db::row('SELECT * FROM customer_tokens WHERE refresh_hash = ?', [$hash]);
        if ($s === null || $t === null || $s['client'] !== (Caller::$client === 'app' ? 'app' : 'web')) {
            return 'gone';
        }
        if ($s['ended_at'] !== null) {
            return $s['ended_why'];
        }
        if ($s['ends_at'] <= Db::now()) {
            return 'old';
        }
        if (Db::value('SELECT status FROM customers WHERE id = ?', [$s['customer_id']]) !== 'active') {
            return 'suspended';
        }
        if ($t['dead_at'] !== null && $t['dead_at'] <= self::justNow()) {
            self::endWhere('id = ?', [$s['id']], 'reused');
            Events::add((int) $s['customer_id'], 'token_reused', 'A sign-in was used twice, so it was ended');
            Letters::security((int) $s['customer_id'], 'reused');
            return 'reused';
        }
        if ($t['proved_at'] === null && $t['dead_at'] === null) {
            self::prove((int) $s['id'], $hash);
        }
        Db::run('UPDATE customer_tokens SET used_at = COALESCE(used_at, ?) WHERE refresh_hash = ?', [Db::now(), $hash]);
        $ends = min($s['last_end_at'], Db::now(DAY * self::most("{$s['client']}Days")));
        Db::run('UPDATE customer_sessions SET last_used_at = ?, ends_at = ? WHERE id = ?', [Db::now(), $ends, $s['id']]);
        return self::pair((int) $s['id'], $hash, $ends);
    }

    public static function end(int $session, string $why = 'out'): void
    {
        self::endWhere('id = ?', [$session], $why);
    }

    public static function endDevice(int $device, string $why = 'device'): void
    {
        self::endWhere('device_id = ?', [$device], $why);
    }

    /** Everywhere, or everywhere else. @return int how many ended */
    public static function endAll(int $customer, ?int $but = null, string $why = 'all'): int
    {
        return self::endWhere('customer_id = ? AND id <> ?', [$customer, $but ?? 0], $why);
    }

    /** @param list<mixed> $values */
    private static function endWhere(string $where, array $values, string $why): int
    {
        return Db::run("UPDATE customer_sessions SET ended_at = ?, ended_why = ? WHERE ended_at IS NULL AND $where", [Db::now(), $why, ...$values])->rowCount();
    }

    /** Signs out whoever asks, also when only the refresh token is still good. */
    public static function out(string $refresh): void
    {
        $session = Caller::session()['id'] ?? ($refresh === '' ? null
            : Db::value('SELECT session_id FROM customer_tokens WHERE refresh_hash = ? AND dead_at IS NULL', [hash('sha256', $refresh)]));
        if ($session !== null) {
            self::end((int) $session);
        }
        if (Caller::$client !== 'app') {
            Cookies::drop();
        }
        Caller::forget();
    }

    /** The session of whoever asks, or a refusal. @return array<string,mixed> */
    public static function need(): array
    {
        return Caller::session() ?? throw new Refused(401, 'sign_in');
    }
}
