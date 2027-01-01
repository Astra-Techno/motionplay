<?php
declare(strict_types=1);

namespace Site\V1;

use Site\Db;

/** Collects the facts about whoever asks and has `Decide` decide. Everything else asks here. */
final class Entitlements
{
    /** Licences for businesses come with the commercial edition; nobody has one on this server yet. */
    public const NO_LICENCE = ['status' => 'none', 'endsAt' => null];
    public const FEATURES = [Decide::COMMERCIAL];

    /** @var array<int,array<string,mixed>> what was read for each customer in this request; 0: a guest */
    private static array $read = [];

    /**
     * @param array<string,mixed>|int|null $customer a row, an id, or null for a guest
     * @param array{version:?string,device:string}|null $app another device than the one that asks
     * @return array<string,mixed> see `Decide`
     */
    public static function facts(array|int|null $customer, ?array $app = null): array
    {
        $id = (int) (is_array($customer) ? $customer['id'] : $customer);
        if (!isset(self::$read[$id])) {
            $row = $id === 0 ? null : Db::row('SELECT id, status, access_version FROM customers WHERE id = ?', [$id]);
            self::$read[$id] = [
                'settings' => AppSettings::current(),
                'games' => Games::facts(),
                'who' => ['signedIn' => $row !== null, 'status' => $row['status'] ?? null, 'deviceRevoked' => self::deviceRevoked($row)],
                'plan' => $row === null ? ['allGames' => false, 'games' => [], 'features' => []] : Plans::facts($id),
                'grants' => $row === null ? [] : Grants::facts($id),
                'licence' => self::NO_LICENCE,
                'accessVersion' => (int) ($row['access_version'] ?? 0),
            ];
        }
        return self::$read[$id] + [
            'app' => $app ?? ['version' => Caller::$version === '' ? null : Caller::$version, 'device' => Caller::$device],
            'now' => Id::time(Db::now()),
        ];
    }

    /** Only when the customer is the one who asks, from this very device. @param array<string,mixed>|null $row */
    private static function deviceRevoked(?array $row): bool
    {
        $s = $row === null ? null : Caller::session();
        return $s !== null && (int) $s['customer_id'] === (int) $row['id']
            && Db::value('SELECT revoked_at FROM customer_devices WHERE id = ?', [$s['device_id']]) !== null;
    }

    /** @param array<string,mixed>|int|null $customer */
    public static function canAccessGame(array|int|null $customer, string $game): bool
    {
        return Decide::game(self::facts($customer), $game)['allowed'];
    }

    /** @param array<string,mixed>|int|null $customer */
    public static function canAccessFeature(array|int|null $customer, string $feature): bool
    {
        return Decide::feature(self::facts($customer), $feature)['allowed'];
    }

    /**
     * With the reason, in the caller's language.
     * @param array<string,mixed>|int|null $customer
     * @param array{version:?string,device:string}|null $app another device than the one that asks
     * @return array<string,mixed>
     */
    public static function getAccessDecision(array|int|null $customer, string $resource, string $type = 'game', ?string $lang = null, ?array $app = null): array
    {
        $facts = self::facts($customer, $app);
        return Decide::inWords($type === 'feature' ? Decide::feature($facts, $resource) : Decide::game($facts, $resource), $lang ?? Caller::$lang);
    }

    /**
     * Everything at once, as `GET /entitlements` gives it, without the document.
     * @param array<string,mixed>|int|null $customer
     * @param array{version:?string,device:string}|null $app another device than the one that asks
     * @return array{version:string,plan:array{code:string,name:string}|null,games:array<string,array<string,mixed>>,features:array<string,array<string,mixed>>}
     */
    public static function getEffectiveEntitlements(array|int|null $customer, ?string $lang = null, ?array $app = null): array
    {
        $facts = self::facts($customer, $app);
        [$games, $features] = [[], []];
        foreach (array_keys($facts['games']) as $id) {
            $games[$id] = self::getAccessDecision($customer, $id, 'game', $lang, $app);
        }
        foreach (self::FEATURES as $name) {
            $features[$name] = self::getAccessDecision($customer, $name, 'feature', $lang, $app);
        }
        $plan = $facts['who']['signedIn'] ? Plans::current((int) (is_array($customer) ? $customer['id'] : $customer)) : null;
        $all = ['plan' => $plan === null ? null : ['code' => $plan['code'], 'name' => $plan['name']], 'games' => $games, 'features' => $features];
        return ['version' => self::version([$facts['accessVersion'], $all])] + $all;
    }

    /** Forgets what was read and reads it again, after a change in the same request. @param array<string,mixed>|int|null $customer @return array<string,mixed> */
    public static function refreshEntitlements(array|int|null $customer): array
    {
        self::forget();
        return self::getEffectiveEntitlements($customer);
    }

    public static function forget(): void
    {
        self::$read = [];
        Games::forget();
        AppSettings::forget();
    }

    /** A plan, a group or a grant of this customer changed: what their devices keep is old now. */
    public static function changed(int $customer): void
    {
        Db::run('UPDATE customers SET access_version = access_version + 1 WHERE id = ?', [$customer]);
        unset(self::$read[$customer]);
    }

    public static function changedCohort(int $cohort): void
    {
        Db::run('UPDATE customers SET access_version = access_version + 1 WHERE id IN (SELECT customer_id FROM cohort_members WHERE cohort_id = ?)', [$cohort]);
        self::$read = [];
    }

    /** A short text that changes whenever something in it changes. */
    public static function version(mixed $what): string
    {
        return substr(hash('sha256', (string) json_encode($what, JSON_UNESCAPED_UNICODE)), 0, 16);
    }
}
