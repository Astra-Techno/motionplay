<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Audit, Db, Leads, Limit, Refused, Text};

use const Site\{HOUR};

/**
 * The customers as the team sees them: the list, one of them with everything around, and what the team may
 * change. The dashboard (Desk\Players) and AdminApi both come here; who may do it they have checked before.
 *
 * It never gives out tokens, codes, one-way codes of devices or Google's number of a person. Of the players
 * in an account it gives the number only: their names and ages are the family's own.
 */
final class CustomerBook
{
    public const STATUS = ['active' => 'Active', 'suspended' => 'Paused'];
    public const PROVIDERS = ['google' => 'Google', 'email' => 'Code by e-mail'];
    /** What one customer can be given here. Founding members are a group, and get theirs as a group. */
    public const GIFTS = ['complimentary', 'promotional', 'early_access'];
    public const SORTS = [
        'new' => 'Newest accounts first', 'old' => 'Oldest accounts first', 'seen' => 'Last seen first', 'name' => 'By name', 'email' => 'By e-mail',
    ];
    private const ORDER = [
        'new' => 'c.created_at DESC, c.id DESC', 'old' => 'c.created_at, c.id', 'seen' => 'last_seen_at DESC, c.id DESC',
        'name' => "c.name = '', c.name, c.email, c.id", 'email' => 'c.email, c.id',
    ];

    /** The plan that holds now, as Plans::current finds it: a paid one before the free one, and none is free. */
    private const PLAN = "COALESCE((SELECT p.code FROM customer_plans cp JOIN plans p ON p.id = cp.plan_id WHERE cp.customer_id = c.id AND cp.state = 'active'
        AND cp.starts_at <= UTC_TIMESTAMP() AND (cp.ends_at IS NULL OR cp.ends_at > UTC_TIMESTAMP()) ORDER BY p.kind = 'free', cp.id DESC LIMIT 1), 'free')";
    private const TV = "EXISTS (SELECT 1 FROM customer_devices d JOIN customer_sessions s ON s.device_id = d.id
        WHERE d.customer_id = c.id AND d.revoked_at IS NULL AND d.kind IN ('android-tv', 'android-tv-box', 'tv-browser') AND s.ended_at IS NULL AND s.ends_at > UTC_TIMESTAMP())";
    private const SEEN = 'COALESCE((SELECT MAX(d.last_seen_at) FROM customer_devices d WHERE d.customer_id = c.id), c.last_login_at)';

    // The list.

    /**
     * @param array<string,mixed> $q find, status, provider, plan, cohort, tv, from, to (days of the owner's), sort
     * @return array{where:string,values:list<mixed>,is:array<string,string>,wrong:array<string,string>} `is`: what was understood
     */
    public static function filter(array $q): array
    {
        [$where, $values, $is, $wrong] = [['1 = 1'], [], [], []];
        $text = static fn(string $k): string => Text::line($q[$k] ?? '');
        if (($find = mb_substr($text('find'), 0, 160)) !== '') {
            $is['find'] = $find;
            $like = '%' . addcslashes($find, '%_\\') . '%';
            $where[] = '(c.email LIKE ? OR c.name LIKE ? OR CONVERT(c.public_id USING utf8mb4) LIKE ?
                OR EXISTS (SELECT 1 FROM customer_identities i WHERE i.customer_id = c.id AND i.email LIKE ?))';
            array_push($values, $like, $like, $like, $like);
        }
        // Chosen from a list. Something that is not in it is said to be wrong: left out, it would show everybody.
        $lists = [
            'status' => ['c.status = ?', static fn(string $v): bool => isset(self::STATUS[$v])],
            'provider' => ['EXISTS (SELECT 1 FROM customer_identities i WHERE i.customer_id = c.id AND i.provider = ?)', static fn(string $v): bool => isset(self::PROVIDERS[$v])],
            'plan' => [self::PLAN . ' = ?', static fn(string $v): bool => Db::value('SELECT 1 FROM plans WHERE code = ?', [$v]) !== null],
            'cohort' => [
                'EXISTS (SELECT 1 FROM cohort_members m JOIN cohorts g ON g.id = m.cohort_id WHERE m.customer_id = c.id AND g.code = ?)',
                static fn(string $v): bool => Db::value('SELECT 1 FROM cohorts WHERE code = ?', [$v]) !== null,
            ],
        ];
        foreach ($lists as $k => [$sql, $there]) {
            if (($v = $text($k)) === '') {
                continue;
            }
            // Names in these lists are plain letters; anything else the database could not even compare.
            if (!preg_match('/^[a-z0-9_-]{1,40}$/D', $v) || !$there($v)) {
                $wrong[$k] = 'invalid';
                continue;
            }
            $is[$k] = $v;
            $where[] = $sql;
            $values[] = $v;
        }
        if (($tv = $text('tv')) !== '') {
            $tv === '1' ? $is['tv'] = '1' : $wrong['tv'] = 'invalid';
            $where[] = self::TV;
        }
        foreach (['from' => ['>=', 0], 'to' => ['<', 1]] as $k => [$sign, $days]) {
            if (($v = $text($k)) === '') {
                continue;
            }
            if (($day = Leads::day($v)) === null) {
                $wrong[$k] = 'invalid';
                continue;
            }
            $is[$k] = $day;
            $where[] = "c.created_at $sign ?";
            $values[] = Leads::utc($day, $days);
        }
        if (($is['from'] ?? '') > ($is['to'] ?? '9999')) {
            $wrong['to'] = 'invalid';
        }
        if (($sort = $text('sort')) !== '') {
            isset(self::SORTS[$sort]) ? $is['sort'] = $sort : $wrong['sort'] = 'invalid';
        }
        return ['where' => implode(' AND ', $where), 'values' => $values, 'is' => $is, 'wrong' => $wrong];
    }

    /**
     * @param array{where:string,values:list<mixed>,is:array<string,string>} $filter
     * @return array{items:list<array<string,mixed>>,page:int,per:int,total:int}
     */
    public static function page(array $filter, int $page, int $per): array
    {
        $total = (int) Db::value("SELECT COUNT(*) FROM customers c WHERE {$filter['where']}", $filter['values']);
        $page = max(1, min($page, (int) ceil($total / $per)));
        $rows = Db::rows(
            'SELECT c.id, c.public_id, c.email, c.name, c.status, c.created_at, c.last_login_at, ' . self::SEEN . ' AS last_seen_at, ' . self::PLAN . ' AS plan, '
                . self::TV . " AS on_tv, (SELECT GROUP_CONCAT(DISTINCT i.provider ORDER BY i.provider) FROM customer_identities i WHERE i.customer_id = c.id) AS providers
             FROM customers c WHERE {$filter['where']} ORDER BY " . self::ORDER[$filter['is']['sort'] ?? 'new'] . ' LIMIT ? OFFSET ?',
            [...$filter['values'], $per, $per * ($page - 1)],
        );
        $badges = [];
        if ($rows !== []) {
            foreach (Db::rows(
                "SELECT DISTINCT m.customer_id, g.badge FROM cohort_members m JOIN cohorts g ON g.id = m.cohort_id WHERE g.badge <> ''
                 AND m.customer_id IN (" . implode(', ', array_fill(0, count($rows), '?')) . ') ORDER BY g.badge',
                array_column($rows, 'id'),
            ) as $b) {
                $badges[$b['customer_id']][] = $b['badge'];
            }
        }
        return [
            'items' => array_map(static fn(array $r): array => [
                'number' => (int) $r['id'], 'id' => $r['public_id'], 'email' => $r['email'], 'name' => $r['name'], 'status' => $r['status'],
                'createdAt' => $r['created_at'], 'lastLoginAt' => $r['last_login_at'], 'lastSeenAt' => $r['last_seen_at'],
                'providers' => $r['providers'] === null ? [] : explode(',', $r['providers']), 'plan' => $r['plan'],
                'badges' => $badges[$r['id']] ?? [], 'onTv' => (bool) $r['on_tv'],
            ], $rows),
            'page' => $page, 'per' => $per, 'total' => $total,
        ];
    }

    /** Counted from the tables. Deleted accounts are in none of the others. @return array{accounts:int,paused:int,deleted:int} */
    public static function counts(): array
    {
        return [
            'accounts' => (int) Db::value('SELECT COUNT(*) FROM customers'),
            'paused' => (int) Db::value("SELECT COUNT(*) FROM customers WHERE status = 'suspended'"),
            'deleted' => (int) Db::value('SELECT COUNT(*) FROM customer_deletions'),
        ];
    }

    public static function number(string $publicId): int
    {
        return (int) (Db::value('SELECT id FROM customers WHERE public_id = ?', [$publicId]) ?? throw new Refused(404, 'There is no such customer.'));
    }

    // One customer.

    /** @return array<string,mixed> the row, or a 404 in words */
    public static function row(int $id): array
    {
        return Db::row('SELECT c.*, ' . self::SEEN . ' AS last_seen_at FROM customers c WHERE c.id = ?', [$id])
            ?? throw new Refused(404, 'There is no such customer. Maybe the account was deleted.');
    }

    /** Everything on the page about them. Times as the database has them. @return array<string,mixed> */
    public static function one(int $id): array
    {
        $c = self::row($id);
        $yes = static fn(mixed $v): ?bool => $v === null ? null : (bool) $v;
        $devices = Db::rows(
            'SELECT d.*, EXISTS (SELECT 1 FROM customer_sessions s WHERE s.device_id = d.id AND s.ended_at IS NULL AND s.ends_at > ?) AS signed_in
             FROM customer_devices d WHERE d.customer_id = ? ORDER BY d.revoked_at IS NOT NULL, d.last_seen_at DESC, d.id DESC LIMIT 200',
            [Db::now(), $id],
        );
        // What may be played depends on the device too. The last one they used says most; without one, a new app on a TV.
        $last = $devices !== [] && $devices[0]['revoked_at'] === null ? $devices[0] : null;
        $app = ['version' => $last === null || $last['app_version'] === '' ? null : $last['app_version'], 'device' => $last['kind'] ?? 'android-tv'];
        $may = Entitlements::getEffectiveEntitlements($id, 'en', $app);
        return [
            'customer' => [
                'number' => $id, 'id' => $c['public_id'], 'email' => $c['email'], 'emailVerifiedAt' => $c['email_verified_at'], 'name' => $c['name'],
                'lang' => $c['lang'], 'country' => $c['country'], 'status' => $c['status'], 'statusWhy' => $c['status_why'],
                'createdAt' => $c['created_at'], 'lastLoginAt' => $c['last_login_at'], 'lastSeenAt' => $c['last_seen_at'],
                'analytics' => $yes($c['analytics']), 'analyticsAt' => $c['analytics_at'], 'marketing' => $yes($c['marketing']), 'marketingAt' => $c['marketing_at'],
                'terms' => $c['terms_version'], 'campaign' => $c['campaign'],
            ],
            'providers' => array_map(
                static fn(array $i): array => ['provider' => $i['provider'], 'email' => $i['email'], 'linkedAt' => $i['created_at'], 'lastUsedAt' => $i['last_used_at']],
                Db::rows('SELECT provider, email, created_at, last_used_at FROM customer_identities WHERE customer_id = ? ORDER BY id', [$id]),
            ),
            'devices' => array_map(static fn(array $d): array => [
                'id' => $d['public_id'], 'name' => $d['name'], 'kind' => $d['kind'], 'os' => $d['os'], 'version' => $d['app_version'],
                'firstSeenAt' => $d['first_seen_at'], 'lastSeenAt' => $d['last_seen_at'], 'removedAt' => $d['revoked_at'], 'signedIn' => (bool) $d['signed_in'],
            ], $devices),
            'plan' => Plans::current($id),
            'access' => ['on' => $last === null ? null : $app, 'games' => $may['games'], 'features' => $may['features']],
            'grants' => array_map(static fn(array $g): array => [
                'id' => (int) $g['id'], 'type' => $g['resource_type'], 'resource' => $g['resource_id'], 'words' => Grants::words($g), 'kind' => $g['kind'],
                'state' => Grants::state($g), 'group' => $g['cohort'], 'note' => $g['note'], 'by' => $g['who'],
                'startsAt' => $g['starts_at'], 'endsAt' => $g['ends_at'], 'revokedAt' => $g['revoked_at'],
            ], Grants::ofCustomer($id)),
            'groups' => array_map(static fn(array $g): array => ['number' => (int) $g['id'], 'code' => $g['code'], 'name' => $g['name'], 'badge' => $g['badge'], 'joinedAt' => $g['created_at']], Db::rows(
                'SELECT g.id, g.code, g.name, g.badge, m.created_at FROM cohort_members m JOIN cohorts g ON g.id = m.cohort_id WHERE m.customer_id = ? ORDER BY m.created_at, g.id',
                [$id],
            )),
            'badges' => Cohorts::badges($id),
            'players' => (int) Db::value('SELECT COUNT(*) FROM players WHERE customer_id = ?', [$id]),
            'play' => self::play($c),
            'team' => self::team($c['public_id']),
            'events' => Events::last($id, 20),
        ];
    }

    /**
     * How they play, only after a clear yes of the customer: the history of rounds is their own. Rounds of
     * players under 18 are left out. Nothing here says who of the family played.
     * @param array<string,mixed> $c
     * @return array<string,mixed> `agreed`: yes, no, never (not asked) or off (for every app)
     */
    private static function play(array $c): array
    {
        $agreed = match (true) {
            !Usage::on() => 'off',
            $c['analytics'] === null => 'never',
            default => (int) $c['analytics'] === 1 ? 'yes' : 'no',
        };
        if ($agreed !== 'yes') {
            return ['agreed' => $agreed];
        }
        $children = implode(', ', array_fill(0, count(Players::CHILDREN), '?'));
        $games = array_map(
            static fn(array $r): array => [
                'id' => $r['game_id'], 'name' => $r['name'] ?? $r['game_id'], 'rounds' => (int) $r['n'], 'completed' => (int) $r['done'], 'seconds' => (int) $r['seconds'], 'lastAt' => $r['last_at'],
            ],
            Db::rows(
                "SELECT s.game_id, MAX(g.name) AS name, COUNT(*) AS n, SUM(s.result = 'completed') AS done, SUM(s.seconds) AS seconds, MAX(s.started_at) AS last_at
                 FROM play_sessions s LEFT JOIN players p ON p.id = s.player_id LEFT JOIN games g ON g.id = s.game_id
                 WHERE s.customer_id = ? AND (p.id IS NULL OR p.age_group NOT IN ($children)) GROUP BY s.game_id ORDER BY n DESC, s.game_id",
                [$c['id'], ...Players::CHILDREN],
            ),
        );
        return [
            'agreed' => 'yes', 'rounds' => array_sum(array_column($games, 'rounds')), 'completed' => array_sum(array_column($games, 'completed')),
            'seconds' => array_sum(array_column($games, 'seconds')), 'lastAt' => $games === [] ? null : max(array_column($games, 'lastAt')), 'games' => $games,
        ];
    }

    /** What the team did with this account, and why: from the activity log, without network addresses. @return list<array<string,mixed>> */
    private static function team(string $publicId): array
    {
        return array_map(static fn(array $r): array => ['at' => $r['created_at'], 'who' => $r['who'], 'what' => $r['what'], 'group' => $r['about'] === "customer $publicId" ? null : $r['about'],
            'words' => $r['about'] === "customer $publicId" ? $r['words'] : ''], Db::rows(
                'SELECT created_at, who, what, about, words FROM audit WHERE about = ? OR words = ? ORDER BY id DESC LIMIT 50',
                ["customer $publicId", "customer $publicId"],
            ));
    }

    // What the team does. Each has a reason, and each is in the activity log.

    /** The log is kept longer than an account, so nobody's address belongs in a reason. */
    public static function why(mixed $v): string
    {
        $why = Text::line($v);
        return match (true) {
            $why === '' => throw new Refused(422, 'Write in a few words why.', ['why' => 'required']),
            mb_strlen($why) > 200 => throw new Refused(422, 'The reason can have 200 letters.', ['why' => 'too_long']),
            preg_match('/\S@\S/u', $why) === 1 => throw new Refused(422, 'Leave the e-mail address out of the reason: it stays in the activity log when the account is gone.', ['why' => 'invalid']),
            default => $why,
        };
    }

    /** Pauses an account or opens it again. @param array<string,mixed> $by @return bool whether it was different before */
    public static function setStatus(int $id, string $status, mixed $why, array $by): bool
    {
        $why = self::why($why);
        if (self::row($id)['status'] === $status) {
            return false;
        }
        match ($status) {
            'suspended' => Customers::suspend($id, $why, $by),
            'active' => Customers::restore($id, $by, $why),
            default => throw new Refused(422, 'An account is active or paused.', ['status' => 'invalid']),
        };
        return true;
    }

    /** @param array<string,mixed> $by */
    public static function signOut(int $id, mixed $why, array $by): void
    {
        self::row($id);
        Customers::endSessions($id, $by, self::why($why));
    }

    /** @param array<string,mixed> $by */
    public static function removeDevice(int $id, string $device, mixed $why, array $by): void
    {
        $why = self::why($why);
        $customer = self::row($id);
        $none = new Refused(404, 'This customer has no such device. Maybe it was removed already.');
        $d = Db::row('SELECT * FROM customer_devices WHERE public_id = ? AND customer_id = ? AND revoked_at IS NULL', [$device, $id]) ?? throw $none;
        Db::together(static function () use ($d, $customer, $why, $by, $none): void {
            Customers::dropDevice($d, ' by our team') || throw $none;
            // Not its name: people call a device "Anu's TV".
            Audit::add($by, 'removed a customer\'s device', 'customer ' . $customer['public_id'], "{$d['kind']}: $why");
        });
    }

    /**
     * Access for this one customer. It always has an end: what should last is a plan, or a grant to a group.
     * @param array<string,mixed> $in type, resource, kind, startsAt?, endsAt (as 2027-01-01T10:00:00Z)
     * @param array<string,mixed> $by
     */
    public static function give(int $id, array $in, mixed $why, array $by): int
    {
        self::row($id);
        $why = self::why($why);
        in_array($in['kind'] ?? null, self::GIFTS, true) || throw new Refused(422, 'Choose why it is given: a present, a promotion or early access.', ['kind' => 'invalid']);
        ($in['endsAt'] ?? null) !== null || throw new Refused(422, 'Choose the last day. Nothing is given to one customer without an end.', ['endsAt' => 'required']);
        return Grants::give(['customer' => $id], ['note' => $why] + $in, $by);
    }

    /** @param array<string,mixed> $by */
    public static function takeBack(int $id, int $grant, mixed $why, array $by): void
    {
        $why = self::why($why);
        // Only their own: what a group was given is taken back from the group.
        Db::value('SELECT 1 FROM grants WHERE id = ? AND customer_id = ?', [$grant, $id]) !== null || throw new Refused(404, 'This customer has no such grant.');
        Grants::revoke($grant, $by, $why);
    }

    /** All that is kept about them, for the customer who asked for it. @param array<string,mixed> $by @return array<string,mixed> */
    public static function export(int $id, mixed $why, array $by): array
    {
        $why = self::why($why);
        $customer = self::row($id);
        Limit::hit('customer-export', (string) $by['id'], 30, HOUR);
        $out = Customers::export($id);
        Events::add($id, 'exported', 'All data was given out by our team');
        Audit::add($by, 'exported a customer\'s data', 'customer ' . $customer['public_id'], $why);
        return $out;
    }

    /** For good. @param string $typed the account's e-mail, so that it is the right one @param array<string,mixed> $by */
    public static function delete(int $id, string $typed, mixed $why, array $by): void
    {
        $customer = self::row($id);
        $why = self::why($why);
        if (mb_strtolower($typed) !== mb_strtolower($customer['email'])) {
            throw new Refused(422, 'Type the e-mail address of this account exactly, so that it is the right one. Nothing was deleted.', ['email' => 'invalid']);
        }
        Db::together(static function () use ($id, $customer, $why, $by): void {
            Customers::delete($id, 'team');
            Audit::add($by, 'deleted a customer\'s account', 'customer ' . $customer['public_id'], $why);
        });
    }
}
