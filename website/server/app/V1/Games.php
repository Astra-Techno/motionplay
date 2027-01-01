<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Audit, Config, Db, Refused, Text};

/** The list of games: what the app is told about them, and what the team may change. */
final class Games
{
    public const STATES = ['released' => 'Released', 'beta' => 'Beta', 'retired' => 'Retired'];
    public const ACCESS = ['free' => 'Free', 'premium' => 'Premium'];
    /** The columns behind the names that the contract uses. */
    private const COLUMNS = [
        'name' => 'name', 'nameTa' => 'name_ta', 'aboutEn' => 'about_en', 'aboutTa' => 'about_ta', 'enabled' => 'enabled', 'access' => 'access',
        'early' => 'early', 'promoUntil' => 'promo_until', 'minVersion' => 'min_version', 'devices' => 'devices', 'status' => 'status', 'order' => 'position',
    ];

    /** @var array<string,array<string,mixed>>|null */
    private static ?array $all = null;

    /** Every game by its id, in the order of the menu, in PHP's own types. @return array<string,array<string,mixed>> */
    public static function all(): array
    {
        if (self::$all === null) {
            self::$all = [];
            foreach (Db::rows('SELECT * FROM games ORDER BY position, id') as $r) {
                self::$all[$r['id']] = [
                    'id' => $r['id'], 'name' => $r['name'], 'nameTa' => $r['name_ta'], 'slug' => $r['slug'], 'aboutEn' => $r['about_en'], 'aboutTa' => $r['about_ta'],
                    'category' => $r['category'], 'enabled' => (bool) $r['enabled'], 'access' => $r['access'], 'early' => (bool) $r['early'],
                    'promoUntil' => Id::time($r['promo_until']), 'minVersion' => $r['min_version'] === '' ? null : $r['min_version'],
                    'devices' => array_values(array_intersect(Caller::KINDS, (array) json_decode($r['devices'], true))),
                    'status' => $r['status'], 'order' => (int) $r['position'], 'createdAt' => Id::time($r['created_at']), 'updatedAt' => Id::time($r['updated_at']),
                ];
            }
        }
        return self::$all;
    }

    public static function forget(): void
    {
        self::$all = null;
    }

    /** @return array<string,mixed> */
    public static function find(string $id): array
    {
        return self::all()[$id] ?? throw new Refused(404, 'There is no such game.');
    }

    /** As `GET /games` gives it. @param array<string,mixed> $g @return array<string,mixed> */
    public static function item(array $g): array
    {
        return [
            'id' => $g['id'], 'name' => $g['name'], 'names' => ['en' => $g['name'], 'ta' => $g['nameTa'] !== '' ? $g['nameTa'] : $g['name']],
            'slug' => $g['slug'], 'about' => ['en' => $g['aboutEn'], 'ta' => $g['aboutTa'] !== '' ? $g['aboutTa'] : $g['aboutEn']], 'category' => $g['category'],
        ] + array_intersect_key($g, array_flip(['enabled', 'access', 'early', 'promoUntil', 'minVersion', 'order', 'devices', 'status', 'createdAt', 'updatedAt']));
    }

    /** What a decision needs to know of each game. @return array<string,array<string,mixed>> */
    public static function facts(): array
    {
        return array_map(self::factsOf(...), self::all());
    }

    /** @param array<string,mixed> $g @return array<string,mixed> */
    private static function factsOf(array $g): array
    {
        return array_intersect_key($g, array_flip(['enabled', 'access', 'early', 'promoUntil', 'minVersion', 'devices', 'status']));
    }

    /**
     * The game as it would be after this change, checked.
     * @param array<string,mixed> $in any of: name, nameTa, aboutEn, aboutTa, enabled, access, early, promoUntil, minVersion, devices, status, order
     * @return array<string,mixed>
     */
    public static function validate(string $id, array $in): array
    {
        $g = array_replace($is = self::find($id), array_intersect_key($in, self::COLUMNS));
        $no = static fn(string $field, string $why) => new Refused(422, $why, [$field => 'invalid']);
        foreach (['name' => [60, 'The name'], 'nameTa' => [120, 'The name in Tamil'], 'aboutEn' => [300, 'The description in English'], 'aboutTa' => [600, 'The description in Tamil']] as $k => [$most, $what]) {
            $g[$k] = is_string($g[$k]) ? Text::line($g[$k]) : throw $no($k, "$what has to be a text.");
            if (mb_strlen($g[$k]) > $most) {
                throw $no($k, "$what can have $most letters.");
            }
        }
        if ($g['name'] === '') {
            throw $no('name', 'Write the name.');
        }
        foreach (['enabled', 'early'] as $k) {
            is_bool($g[$k]) || throw $no($k, "$k is yes or no.");
        }
        is_string($g['access']) && isset(self::ACCESS[$g['access']]) || throw $no('access', 'Choose free or premium.');
        is_string($g['status']) && isset(self::STATES[$g['status']]) || throw $no('status', 'Choose a state.');
        is_int($g['order']) && $g['order'] >= 1 && $g['order'] <= 999 || throw $no('order', 'The place in the menu is a number from 1 to 999.');
        $g['minVersion'] === null || AppSettings::isVersion($g['minVersion']) || throw $no('minVersion', 'A version has to look like 1.4. Empty: every version may play.');
        $g['promoUntil'] === null || ($when = Id::when($g['promoUntil'])) !== null || throw $no('promoUntil', 'That is no date.');
        $g['promoUntil'] = Id::time($when ?? null);
        if (!is_array($g['devices']) || array_diff(array_map(static fn($v) => is_string($v) ? $v : '', $g['devices']), Caller::KINDS) !== []) {
            throw $no('devices', 'Choose the devices from the list.');
        }
        $g['devices'] = array_values(array_intersect(Caller::KINDS, $g['devices']));
        if (count($g['devices']) === count(Caller::KINDS)) {
            // All of them, and the kinds that come later.
            $g['devices'] = [];
        }
        $g['changed'] = array_keys(array_filter(self::COLUMNS, static fn(string $column, string $k) => $g[$k] !== $is[$k], ARRAY_FILTER_USE_BOTH));
        return $g;
    }

    /**
     * What a change would do, before it is made: who could play before and could not afterwards. It asks
     * the same decision as the app. Guests use no account, so nobody can count them.
     * @param array<string,mixed> $new from `validate`
     * @return array{loses:bool,customers:int,of:int,kinds:list<string>,older:?string,code:string}
     */
    public static function effect(string $id, array $new): array
    {
        [$before, $after] = [self::factsOf(self::find($id)), self::factsOf($new)];
        $settings = AppSettings::current();
        $may = static function (array $game, string $kind, ?string $version, bool $early) use ($settings): bool {
            $grant = ['type' => 'game', 'resource' => 'x', 'kind' => 'early_access', 'startsAt' => '', 'endsAt' => null, 'revokedAt' => null];
            return Decide::game([
                'settings' => $settings, 'games' => ['x' => $game], 'app' => ['version' => $version, 'device' => $kind],
                'who' => ['signedIn' => true, 'status' => 'active', 'deviceRevoked' => false], 'plan' => Plans::facts(null),
                'grants' => $early ? [$grant] : [], 'licence' => Entitlements::NO_LICENCE, 'now' => Id::time(Db::now()),
            ], 'x')['allowed'];
        };
        $lost = static fn(string $kind, ?string $version, bool $early): bool => $may($before, $kind, $version, $early) && !$may($after, $kind, $version, $early);

        // Each sort of device that a customer has, once for those who test early and once for the others.
        $customers = 0;
        $there = Db::rows("SELECT d.kind, d.app_version FROM customer_devices d JOIN customers c ON c.id = d.customer_id
            WHERE d.revoked_at IS NULL AND c.status = 'active' GROUP BY d.kind, d.app_version");
        foreach ([true, false] as $early) {
            $out = array_values(array_filter($there, static fn($d) => $lost($d['kind'], $d['app_version'] === '' ? null : $d['app_version'], $early)));
            if ($out !== []) {
                $customers += (int) Db::value(
                    "SELECT COUNT(DISTINCT d.customer_id) FROM customer_devices d JOIN customers c ON c.id = d.customer_id
                     WHERE d.revoked_at IS NULL AND c.status = 'active' AND " . ($early ? '' : 'NOT ') . 'd.customer_id IN (' . self::EARLY . ')
                     AND (' . implode(' OR ', array_fill(0, count($out), '(d.kind = ? AND d.app_version = ?)')) . ')',
                    [$id, $id, ...array_merge(...array_map(static fn($d) => [$d['kind'], $d['app_version']], $out))],
                );
            }
        }
        $kinds = array_values(array_filter(Caller::KINDS, static fn($k) => $lost($k, null, false)));
        // Older apps lose it beside that, when only the version stands in their way.
        $least = $after['minVersion'];
        $older = $least !== null && Decide::older($before['minVersion'] ?? '0.0', $least) && $before['enabled'] && $before['status'] !== 'retired' ? $least : null;
        return [
            'loses' => $customers > 0 || $kinds !== [] || $older !== null,
            'customers' => $customers,
            'of' => (int) Db::value("SELECT COUNT(DISTINCT d.customer_id) FROM customer_devices d JOIN customers c ON c.id = d.customer_id WHERE d.revoked_at IS NULL AND c.status = 'active'"),
            'kinds' => $kinds,
            'older' => $older,
            'code' => Config::sign('game-change', $id . json_encode(array_intersect_key($new, self::COLUMNS))),
        ];
    }

    /** Customers with early access to one game (twice its id), by themselves or by a group. */
    private const EARLY = "SELECT g.customer_id FROM grants g WHERE g.customer_id IS NOT NULL AND g.kind = 'early_access' AND g.revoked_at IS NULL
          AND g.starts_at <= UTC_TIMESTAMP() AND (g.ends_at IS NULL OR g.ends_at > UTC_TIMESTAMP()) AND (g.resource_type = 'all_games' OR (g.resource_type = 'game' AND g.resource_id = ?))
        UNION SELECT m.customer_id FROM grants g JOIN cohort_members m ON m.cohort_id = g.cohort_id WHERE g.kind = 'early_access' AND g.revoked_at IS NULL
          AND g.starts_at <= UTC_TIMESTAMP() AND (g.ends_at IS NULL OR g.ends_at > UTC_TIMESTAMP()) AND (g.resource_type = 'all_games' OR (g.resource_type = 'game' AND g.resource_id = ?))";

    /**
     * @param array<string,mixed> $in as `validate`
     * @param array<string,mixed> $user who does it
     * @param string $sure the `code` of the effect that was shown and agreed to; needed when somebody loses the game
     * @return bool whether anything was changed
     */
    public static function change(string $id, array $in, array $user, string $sure = '', ?string $from = null): bool
    {
        return Db::together(static function () use ($id, $in, $user, $sure, $from): bool {
            Db::row('SELECT id FROM games WHERE id = ? FOR UPDATE', [$id]);
            self::forget();
            $old = self::find($id);
            if ($from !== null && $from !== self::stamp($old)) {
                throw new Refused(422, 'Somebody changed this game in the meantime. Look at it again, then make your change once more.');
            }
            $new = self::validate($id, $in);
            if ($new['changed'] === []) {
                return false;
            }
            $effect = self::effect($id, $new);
            if ($effect['loses'] && !hash_equals($effect['code'], $sure)) {
                throw new Refused(422, 'This change takes the game away from people. Read what happens, tick the confirmation and save again.', ['sure' => 'confirm']);
            }
            $set = ['updated_at' => Db::now()];
            foreach ($new['changed'] as $k) {
                $set[self::COLUMNS[$k]] = match ($k) {
                    'devices' => json_encode($new[$k]),
                    'minVersion' => (string) $new[$k],
                    'promoUntil' => $new[$k] === null ? null : Id::when($new[$k]),
                    default => $new[$k],
                };
            }
            $names = implode(', ', array_map(static fn(string $n) => "$n = ?", array_keys($set)));
            Db::run("UPDATE games SET $names WHERE id = ?", [...array_values($set), $id]);
            Audit::add($user, 'changed a game', $id, implode(', ', array_map(static fn($k) => str_starts_with($k, 'about') || str_starts_with($k, 'name')
                ? "$k: new words" : "$k: " . self::say($old[$k]) . ' to ' . self::say($new[$k]), $new['changed'])));
            self::forget();
            return true;
        });
    }

    private static function say(mixed $v): string
    {
        return match (true) {
            is_bool($v) => $v ? 'yes' : 'no',
            is_array($v) => $v === [] ? 'all' : implode(' ', $v),
            default => (string) ($v ?? 'none'),
        };
    }

    /** Changes with everything that can be edited. @param array<string,mixed> $g */
    public static function stamp(array $g): string
    {
        return substr(hash('sha256', (string) json_encode(array_intersect_key($g, self::COLUMNS))), 0, 16);
    }

    /** Customers whose app says it is older than this. */
    public static function customersBelow(string $version): int
    {
        $old = array_values(array_filter(
            array_column(Db::rows("SELECT DISTINCT app_version FROM customer_devices WHERE revoked_at IS NULL AND app_version <> ''"), 'app_version'),
            static fn(string $v): bool => Decide::older($v, $version),
        ));
        return $old === [] ? 0 : (int) Db::value(
            'SELECT COUNT(DISTINCT customer_id) FROM customer_devices WHERE revoked_at IS NULL AND app_version IN (' . implode(', ', array_fill(0, count($old), '?')) . ')',
            $old,
        );
    }
}
