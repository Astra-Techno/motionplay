<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Config, Db, Refused, Text};

use const Site\{DAY};

/**
 * Staying signed in. A session holds a family of token pairs: a short access token, and a refresh
 * token that is exchanged for the next pair and then worth nothing.
 *
 * - Only one-way codes of tokens are kept.
 * - An old refresh token that comes back means one of two things. Either the answer with the new pair
 *   got lost on the way: then nobody has used the new pair, and the device gets another one. Or two
 *   have the same token, the customer and a thief: then the newer pair was used already, and the whole
 *   session ends for both. So a bad connection never signs anybody out, and a copied token always shows.
 */
final class Sessions
{
    /** Seconds; config.php may say otherwise under `accounts`. */
    private static function most(string $what): int
    {
        return (int) Config::get("accounts.$what", ['accessSeconds' => 900, 'webDays' => 30, 'appDays' => 90, 'longestDays' => 365][$what]);
    }

    /**
     * Opens a session for this device and hands the tokens over in the caller's own way.
     * @return array<string,mixed> what belongs into the answer: `tokens` for the app, nothing for a browser
     */
    public static function open(int $customer, int $device): array
    {
        $client = Caller::$client === 'app' ? 'app' : 'web';
        $tokens = Db::together(static function () use ($customer, $device, $client): array {
            // The same installation again: its earlier session is over.
            self::endWhere('device_id = ?', [$device], 'again');
            $session = Db::insert('customer_sessions', [
                'customer_id' => $customer, 'device_id' => $device, 'client' => $client,
                'created_at' => Db::now(), 'last_used_at' => Db::now(),
                'ends_at' => Db::now(DAY * self::most("{$client}Days")), 'last_end_at' => Db::now(DAY * self::most('longestDays')),
            ]);
            return self::pair($session, null, $client);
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
    private static function pair(int $session, ?string $parent, string $client): array
    {
        [$access, $refresh] = [Text::token(), Text::token()];
        Db::insert('customer_tokens', [
            'refresh_hash' => hash('sha256', $refresh), 'access_hash' => hash('sha256', $access), 'session_id' => $session,
            'parent' => $parent, 'created_at' => Db::now(), 'access_ends_at' => Db::now(self::most('accessSeconds')),
        ]);
        return [
            'access' => $access, 'accessEndsIn' => self::most('accessSeconds'),
            'refresh' => $refresh, 'refreshEndsIn' => DAY * self::most("{$client}Days"),
        ];
    }

    /** @return array<string,mixed>|null */
    public static function of(string $access): ?array
    {
        if ($access === '') {
            return null;
        }
        $row = Db::row(
            'SELECT s.id, s.customer_id, s.device_id, s.client, s.last_used_at, c.status, c.access_version, t.refresh_hash, t.parent, t.proved_at
             FROM customer_tokens t JOIN customer_sessions s ON s.id = t.session_id JOIN customers c ON c.id = s.customer_id
             WHERE t.access_hash = ? AND t.dead = 0 AND t.access_ends_at > ? AND s.ended_at IS NULL AND s.ends_at > ?',
            [hash('sha256', $access), Db::now(), Db::now()],
        );
        if ($row === null || $row['client'] !== (Caller::$client === 'app' ? 'app' : 'web')) {
            return null;
        }
        if ($row['proved_at'] === null && !self::prove($row)) {
            return null;
        }
        if ($row['last_used_at'] < Db::now(-300)) {
            Db::run('UPDATE customer_sessions SET last_used_at = ? WHERE id = ?', [Db::now(), $row['id']]);
            Db::run("UPDATE customer_devices SET last_seen_at = ?, app_version = IF(? <> '', ?, app_version) WHERE id = ?", [Db::now(), Caller::$version, Caller::$version, $row['device_id']]);
        }
        return $row;
    }

    /** The device has this pair. Others made for the same lost answer are worth nothing now. @param array<string,mixed> $token */
    private static function prove(array $token): bool
    {
        return Db::together(static function () use ($token): bool {
            $session = (int) ($token['session_id'] ?? $token['id']);
            Db::row('SELECT id FROM customer_sessions WHERE id = ? FOR UPDATE', [$session]);
            $now = Db::row('SELECT dead FROM customer_tokens WHERE refresh_hash = ?', [$token['refresh_hash']]);
            if ($now === null || $now['dead']) {
                return false;
            }
            Db::run('UPDATE customer_tokens SET proved_at = ? WHERE refresh_hash = ? AND proved_at IS NULL', [Db::now(), $token['refresh_hash']]);
            if ($token['parent'] !== null) {
                Db::run('UPDATE customer_tokens SET dead = 1 WHERE session_id = ? AND parent = ? AND refresh_hash <> ?', [$session, $token['parent'], $token['refresh_hash']]);
            }
            return true;
        });
    }

    /**
     * Exchanges a refresh token for the next pair.
     * @return array<string,mixed> as `open`
     */
    public static function refresh(string $refresh): array
    {
        $out = preg_match('/^[A-Za-z0-9_-]{43}$/D', $refresh)
            ? Db::together(static fn(): array|string => self::exchange(hash('sha256', $refresh)))
            : 'gone';
        if (is_string($out)) {
            if (Caller::$client !== 'app') {
                Cookies::drop();
            }
            throw new Problem(401, 'signed_out', ['why' => $out]);
        }
        return self::hand($out);
    }

    /** @return array<string,mixed>|string the new pair, or why there is none */
    private static function exchange(string $hash): array|string
    {
        $at = Db::value('SELECT session_id FROM customer_tokens WHERE refresh_hash = ?', [$hash]);
        if ($at === null) {
            return 'gone';
        }
        // One at a time for each session: of two exchanges at once, the second sees what the first did.
        $s = Db::row(
            'SELECT s.*, c.status FROM customer_sessions s JOIN customers c ON c.id = s.customer_id WHERE s.id = ? FOR UPDATE',
            [$at],
        );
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
        if ($s['status'] !== 'active') {
            return 'suspended';
        }
        $stolen = (bool) $t['dead'];
        if ($t['used_at'] !== null) {
            $stolen = $stolen || (int) Db::value(
                'SELECT COUNT(*) FROM customer_tokens WHERE session_id = ? AND parent = ? AND (proved_at IS NOT NULL OR used_at IS NOT NULL)',
                [$s['id'], $hash],
            ) > 0;
        }
        if ($stolen) {
            self::endWhere('id = ?', [$s['id']], 'reused');
            Events::add((int) $s['customer_id'], 'token_reused', 'A sign-in was used twice, so it was ended');
            Letters::security((int) $s['customer_id'], 'reused');
            return 'reused';
        }
        if ($t['proved_at'] === null) {
            self::prove($t);
        }
        Db::run('UPDATE customer_tokens SET used_at = COALESCE(used_at, ?) WHERE refresh_hash = ?', [Db::now(), $hash]);
        Db::run(
            'UPDATE customer_sessions SET last_used_at = ?, ends_at = LEAST(last_end_at, ?) WHERE id = ?',
            [Db::now(), Db::now(DAY * self::most("{$s['client']}Days")), $s['id']],
        );
        return self::pair((int) $s['id'], $hash, $s['client']);
    }

    public static function end(int $session, string $why = 'out'): void
    {
        self::endWhere('id = ?', [$session], $why);
    }

    public static function endDevice(int $device, string $why = 'device'): void
    {
        self::endWhere('device_id = ?', [$device], $why);
    }

    /** Everywhere, or everywhere else. */
    public static function endAll(int $customer, ?int $but = null, string $why = 'all'): void
    {
        self::endWhere('customer_id = ? AND id <> ?', [$customer, $but ?? 0], $why);
    }

    /** @param list<mixed> $values */
    private static function endWhere(string $where, array $values, string $why): void
    {
        Db::run("UPDATE customer_sessions SET ended_at = ?, ended_why = ? WHERE ended_at IS NULL AND $where", [Db::now(), $why, ...$values]);
    }

    /** Signs out whoever asks, also when only the refresh token is still good. */
    public static function out(string $refresh): void
    {
        $session = Caller::session()['id'] ?? ($refresh === '' ? null
            : Db::value('SELECT session_id FROM customer_tokens WHERE refresh_hash = ? AND dead = 0', [hash('sha256', $refresh)]));
        if ($session !== null) {
            self::end((int) $session);
        }
        if (Caller::$client !== 'app') {
            Cookies::drop();
        }
        Caller::forget();
    }

    /** For a customer who has to say again who they are, such as before deleting. */
    public static function need(): array
    {
        return Caller::session() ?? throw new Refused(401, 'sign_in');
    }
}
