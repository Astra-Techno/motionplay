<?php
declare(strict_types=1);

namespace Site\V1;

use Site\Db;

/** What the app asks at its start: settings, games, plans, and what this very person may play. */
final class Access
{
    /** @return list<array{0:string,1:string,2:callable}> */
    public static function routes(): array
    {
        return [
            ['GET', 'config', self::config(...)],
            ['GET', 'games', self::games(...)],
            ['GET', 'plans', self::plans(...)],
            ['GET', 'entitlements', self::entitlements(...)],
        ];
    }

    /** @return array<string,mixed> */
    private static function config(): array
    {
        return self::open(['settings' => AppSettings::current(), 'signIn' => AppSettings::signIn(), 'offlineDays' => OfflinePaper::days()])
            + ['serverTime' => Id::time(Db::now())];
    }

    /** @return array<string,mixed> */
    private static function games(): array
    {
        return self::open(['items' => array_values(array_map(Games::item(...), Games::all()))]);
    }

    /** @return array<string,mixed> */
    private static function plans(): array
    {
        return self::open(['items' => Plans::offered()]);
    }

    /**
     * An answer that is the same for everybody: a browser may keep it for a minute, and afterwards ask
     * only whether it is still true.
     * @param array<string,mixed> $all
     * @return array<string,mixed>
     */
    private static function open(array $all): array
    {
        $version = Entitlements::version($all);
        // `private`: other people's caches on the way do not all look at the address of the page that asks.
        header('Cache-Control: private, max-age=60');
        header("ETag: \"$version\"");
        $has = array_map(static fn(string $v) => trim((string) preg_replace('#^\s*W/#', '', $v), " \""), explode(',', (string) ($_SERVER['HTTP_IF_NONE_MATCH'] ?? '')));
        if (in_array($version, $has, true)) {
            Router::$status = 304;
        }
        return ['version' => $version] + $all;
    }

    /** Guests too, and without an installation's number. @return array<string,mixed> */
    private static function entitlements(): array
    {
        $s = Caller::session();
        $customer = $s === null ? null : Db::row('SELECT * FROM customers WHERE id = ?', [$s['customer_id']]);
        $has = Entitlements::getEffectiveEntitlements($customer);
        // Only for the device that the session belongs to.
        $mine = $customer !== null && Caller::$install !== ''
            && hash_equals((string) Db::value('SELECT install_hash FROM customer_devices WHERE id = ? AND revoked_at IS NULL', [$s['device_id']]), Caller::installHash());
        return $has + ['document' => $mine ? OfflinePaper::make($customer, Caller::$install, $has) : null];
    }
}
