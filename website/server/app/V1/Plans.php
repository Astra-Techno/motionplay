<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Audit, Db, Refused};

/**
 * Plans, and which one a customer has. In this release there is one: free, for everybody, without any
 * payment. The others are only prepared (docs/account-growth-platform/SUBSCRIPTION_MIGRATION_PLAN.md).
 */
final class Plans
{
    public const KINDS = [
        'free' => 'Free', 'individual' => 'Individual', 'family' => 'Family', 'school' => 'School', 'studio' => 'Studio', 'event' => 'Event',
        'commercial' => 'Commercial', 'enterprise' => 'Enterprise',
    ];
    /** What a plan may limit; 0: no limit. */
    public const LIMITS = ['players' => 'Players of a family', 'devices' => 'Devices signed in at the same time'];
    /** Those that something really counts. Only they are shown: nothing counts signed-in devices yet. */
    public const COUNTED = ['players'];

    /** Gives the free plan to a customer who has none. Again and again: nothing changes. No payment is thought of. */
    public static function assignFree(int $customer, string $source = 'registration'): void
    {
        if (!in_array($source, ['registration', 'migration', 'admin'], true)) {
            throw new \LogicException('a free plan does not come from there');
        }
        Db::together(static function () use ($customer, $source): void {
            // One at a time for each customer, so that two sign-ins at once do not make two plans.
            if (Db::value('SELECT id FROM customers WHERE id = ? FOR UPDATE', [$customer]) === null || self::row($customer) !== null) {
                return;
            }
            Db::insert('customer_plans', [
                'customer_id' => $customer, 'plan_id' => self::free()['id'], 'starts_at' => Db::now(), 'state' => 'active', 'source' => $source, 'created_at' => Db::now(),
            ]);
            Entitlements::changed($customer);
        });
    }

    /** @return array<string,mixed> the row of the free plan */
    public static function free(): array
    {
        return Db::row("SELECT * FROM plans WHERE code = 'free'") ?? throw new \LogicException('the free plan is missing');
    }

    /** The plan that holds now; a paid one, if there ever is one, before the free one. @return array<string,mixed>|null */
    private static function row(int $customer): ?array
    {
        return Db::row(
            "SELECT p.*, c.starts_at, c.ends_at, c.source FROM customer_plans c JOIN plans p ON p.id = c.plan_id
             WHERE c.customer_id = ? AND c.state = 'active' AND c.starts_at <= ? AND (c.ends_at IS NULL OR c.ends_at > ?)
             ORDER BY p.kind = 'free', c.id DESC LIMIT 1",
            [$customer, Db::now(), Db::now()],
        );
    }

    /**
     * Whoever has no plan is treated as having the free one.
     * @return array{code:string,name:string,kind:string,limits:array<string,int>,startsAt:?string,endsAt:?string,source:string}
     */
    public static function current(int $customer): array
    {
        $p = self::row($customer) ?? self::free();
        return [
            'code' => $p['code'], 'name' => $p['name'], 'kind' => $p['kind'], 'limits' => self::limits($p),
            'startsAt' => Id::time($p['starts_at'] ?? null), 'endsAt' => Id::time($p['ends_at'] ?? null), 'source' => $p['source'] ?? '',
        ];
    }

    /** @param array<string,mixed> $plan @return array<string,int> */
    public static function limits(array $plan): array
    {
        $config = (array) json_decode($plan['config'], true);
        return array_map(static fn(string $k): int => max(0, (int) ($config[$k] ?? 0)), array_combine(array_keys(self::LIMITS), array_keys(self::LIMITS)));
    }

    /** How many a customer may have; 0: as many as they like. */
    public static function limit(int $customer, string $what): int
    {
        return self::current($customer)['limits'][$what] ?? 0;
    }

    /** What a decision needs to know of the plan; null: a customer without anything special. @return array{allGames:bool,games:list<string>,features:array<string,mixed>} */
    public static function facts(?int $customer): array
    {
        $p = ($customer === null ? null : self::row($customer)) ?? self::free();
        return [
            'allGames' => (bool) $p['all_games'],
            'games' => array_column(Db::rows('SELECT game_id FROM plan_games WHERE plan_id = ? ORDER BY game_id', [$p['id']]), 'game_id'),
            'features' => array_map(static fn($c) => json_decode($c, true) ?? [], array_column(Db::rows('SELECT feature, config FROM plan_features WHERE plan_id = ? ORDER BY feature', [$p['id']]), 'config', 'feature')),
        ];
    }

    /** As `GET /plans` gives them. Only active ones, and none of them costs anything. @return list<array<string,mixed>> */
    public static function offered(): array
    {
        return array_map(
            static fn($p) => ['code' => $p['code'], 'name' => $p['name'], 'kind' => $p['kind'], 'price' => 0, 'billingRequired' => false],
            Db::rows("SELECT * FROM plans WHERE active = 1 AND billing_required = 0 AND kind = 'free' ORDER BY id"),
        );
    }

    private const WITHOUT = "NOT EXISTS (SELECT 1 FROM customer_plans p WHERE p.customer_id = c.id AND p.state = 'active' AND (p.ends_at IS NULL OR p.ends_at > UTC_TIMESTAMP()))";

    public static function without(): int
    {
        return (int) Db::value('SELECT COUNT(*) FROM customers c WHERE ' . self::WITHOUT);
    }

    /** The step that gives the free plan to customers without one. @param array<string,mixed>|null $user @return int how many got it */
    public static function giveMissing(?array $user = null, int $most = 2000): int
    {
        $list = array_column(Db::rows('SELECT c.id FROM customers c WHERE ' . self::WITHOUT . ' ORDER BY c.id LIMIT ?', [$most]), 'id');
        foreach ($list as $id) {
            self::assignFree((int) $id, 'migration');
        }
        if ($list !== []) {
            Audit::add($user, 'gave the free plan', count($list) . ' customers');
        }
        return count($list);
    }

    /** Limits of the free plan. Nobody loses what they have: a limit only stops new ones. @param array<string,int> $limits @param array<string,mixed> $user */
    public static function setLimits(array $limits, array $user): void
    {
        Db::together(static function () use ($limits, $user): void {
            $p = Db::row("SELECT * FROM plans WHERE code = 'free' FOR UPDATE") ?? throw new Refused(404, 'There is no such plan.');
            $old = self::limits($p);
            $words = [];
            foreach ($limits as $k => $n) {
                if (!isset(self::LIMITS[$k]) || $n < 0 || $n > 1000) {
                    throw new Refused(422, 'A limit is a number from 0 to 1000. 0 means: no limit.', [(string) $k => 'invalid']);
                }
                if ($n !== $old[$k]) {
                    $words[] = "$k: {$old[$k]} to $n";
                }
            }
            if ($words !== []) {
                Db::update('plans', (int) $p['id'], ['config' => json_encode($limits + (array) json_decode($p['config'], true)), 'updated_at' => Db::now()]);
                Audit::add($user, 'changed the limits of a plan', $p['code'], implode(', ', $words));
            }
        });
    }
}
