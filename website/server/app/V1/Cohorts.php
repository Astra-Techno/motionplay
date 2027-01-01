<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Audit, Db, Leads, Refused, Text};

/**
 * Groups of customers: founding members, a campaign, beta testers. Being in a group gives a badge and
 * nothing else. What a group may play early or for free is a grant, with its own start and end.
 */
final class Cohorts
{
    /** @return list<array<string,mixed>> */
    public static function all(): array
    {
        return array_map(self::open(...), Db::rows(
            'SELECT c.*, (SELECT COUNT(*) FROM cohort_members m WHERE m.cohort_id = c.id) AS members FROM cohorts c ORDER BY c.id',
        ));
    }

    /** @return array<string,mixed> */
    public static function find(int $id): array
    {
        return self::open(Db::row('SELECT c.*, (SELECT COUNT(*) FROM cohort_members m WHERE m.cohort_id = c.id) AS members FROM cohorts c WHERE c.id = ?', [$id])
            ?? throw new Refused(404, 'There is no such group.'));
    }

    /** @param array<string,mixed> $row @return array<string,mixed> */
    private static function open(array $row): array
    {
        return ['id' => (int) $row['id'], 'members' => (int) $row['members'], 'rule' => (array) json_decode($row['rule'], true)] + $row;
    }

    /**
     * Makes a group (id 0) or changes one. Who is in it already stays in it.
     * @param array<string,mixed> $in name, badge, code (only for a new one), from, to (days), campaign
     * @param array<string,mixed> $user
     */
    public static function save(int $id, array $in, array $user): int
    {
        $no = static fn(string $field, string $why) => new Refused(422, $why, [$field => 'invalid']);
        $text = static fn(string $k): string => Text::line($in[$k] ?? '');
        [$name, $badge, $campaign] = [$text('name'), $text('badge'), strtolower($text('campaign'))];
        if ($name === '' || mb_strlen($name) > 60) {
            throw $no('name', 'The group needs a name of at most 60 letters.');
        }
        if (mb_strlen($badge) > 40) {
            throw $no('badge', 'A badge can have 40 letters.');
        }
        if (preg_match('/life\W*(time|long)|forever|வாழ்நாள்|என்றென்றும்/iu', "$name $badge")) {
            throw $no('badge', 'Do not promise something for life in a name or a badge. Say what is given and until when with a grant.');
        }
        $rule = [];
        foreach (['from', 'to'] as $k) {
            if ($text($k) !== '') {
                $rule[$k] = Leads::day($text($k)) ?? throw $no($k, 'That is no date.');
            }
        }
        if (isset($rule['from'], $rule['to']) && $rule['from'] > $rule['to']) {
            throw $no('to', 'The last day comes before the first.');
        }
        if ($campaign !== '') {
            $rule['campaign'] = preg_match('/^[a-z0-9][a-z0-9_-]{0,39}$/D', $campaign) ? $campaign : throw $no('campaign', 'The name of a campaign has small letters, digits and dashes only, as in the link.');
        }
        $values = ['name' => $name, 'badge' => $badge, 'rule' => json_encode((object) $rule)];
        if ($id !== 0) {
            $old = self::find($id);
            Db::update('cohorts', $id, $values);
            if ($old['badge'] !== $badge) {
                Entitlements::changedCohort($id);
            }
            Audit::add($user, 'changed a group', $old['code'], self::ruleWords($rule));
            return $id;
        }
        $code = strtolower($text('code'));
        if (!preg_match('/^[a-z0-9][a-z0-9-]{1,39}$/D', $code)) {
            throw $no('code', 'The short name has small letters, digits and dashes only, for example founding.');
        }
        try {
            $id = Db::insert('cohorts', $values + ['code' => $code, 'created_at' => Db::now()]);
        } catch (\PDOException $e) {
            throw Db::isTwice($e) ? $no('code', 'There is a group with this short name already.') : $e;
        }
        Audit::add($user, 'made a group', $code, self::ruleWords($rule));
        return $id;
    }

    /** @param array<string,string> $rule */
    public static function ruleWords(array $rule): string
    {
        $out = [];
        if (isset($rule['from']) || isset($rule['to'])) {
            $out[] = 'opened an account' . (isset($rule['from']) ? " from {$rule['from']}" : '') . (isset($rule['to']) ? " to {$rule['to']}" : '');
        }
        if (isset($rule['campaign'])) {
            $out[] = "came by the campaign {$rule['campaign']}";
        }
        return $out === [] ? 'by hand only' : implode(' and ', $out);
    }

    /** All conditions of a rule as SQL about customers `c`; null for a group without a rule. @param array<string,string> $rule @return array{0:string,1:list<string>}|null */
    private static function where(array $rule): ?array
    {
        [$where, $values] = [[], []];
        foreach (['from' => ['c.created_at >= ?', 0], 'to' => ['c.created_at < ?', 1]] as $k => [$sql, $plus]) {
            if (isset($rule[$k])) {
                $where[] = $sql;
                $values[] = Leads::utc($rule[$k], $plus);
            }
        }
        if (isset($rule['campaign'])) {
            $where[] = 'c.campaign = ?';
            $values[] = $rule['campaign'];
        }
        return $where === [] ? null : [implode(' AND ', $where), $values];
    }

    /** At registration: into every group whose rule fits. @return list<string> the groups' short names */
    public static function join(int $customer, string $campaign = ''): array
    {
        $created = Db::value('SELECT created_at FROM customers WHERE id = ?', [$customer]);
        $campaign = strtolower(trim($campaign));
        $in = [];
        foreach ($created === null ? [] : self::all() as $c) {
            $r = $c['rule'];
            if ($r === []
                || isset($r['from']) && $created < Leads::utc($r['from'])
                || isset($r['to']) && $created >= Leads::utc($r['to'], 1)
                || isset($r['campaign']) && $r['campaign'] !== $campaign) {
                continue;
            }
            if (self::put($c['id'], $customer, 'rule')) {
                $in[] = $c['code'];
            }
        }
        return $in;
    }

    private static function put(int $cohort, int $customer, string $source): bool
    {
        $new = Db::run('INSERT IGNORE INTO cohort_members (cohort_id, customer_id, source, created_at) VALUES (?, ?, ?, ?)', [$cohort, $customer, $source, Db::now()])->rowCount() > 0;
        if ($new) {
            Entitlements::changed($customer);
        }
        return $new;
    }

    /** How many customers a rule fits who are not in the group yet. @param array<string,mixed> $cohort */
    public static function waiting(array $cohort): int
    {
        $w = self::where($cohort['rule']);
        return $w === null ? 0 : (int) Db::value(
            "SELECT COUNT(*) FROM customers c WHERE {$w[0]} AND NOT EXISTS (SELECT 1 FROM cohort_members m WHERE m.cohort_id = ? AND m.customer_id = c.id)",
            [...$w[1], $cohort['id']],
        );
    }

    /** Puts the customers who are there already into the group, by its rule. @param array<string,mixed> $user @return int how many came in */
    public static function apply(int $id, array $user): int
    {
        return Db::together(static function () use ($id, $user): int {
            $c = self::find($id);
            [$where, $values] = self::where($c['rule']) ?? throw new Refused(422, 'This group has no rule. Write a first day, a last day or a campaign first.');
            $who = "$where AND NOT EXISTS (SELECT 1 FROM cohort_members m WHERE m.cohort_id = ? AND m.customer_id = c.id)";
            Db::run("UPDATE customers c SET c.access_version = c.access_version + 1 WHERE $who", [...$values, $id]);
            $n = Db::run("INSERT IGNORE INTO cohort_members (cohort_id, customer_id, source, created_at) SELECT ?, c.id, 'rule', ? FROM customers c WHERE $who", [$id, Db::now(), ...$values, $id])->rowCount();
            Audit::add($user, 'filled a group by its rule', $c['code'], "$n customers came in");
            return $n;
        });
    }

    /** By hand, found by e-mail or number. @param array<string,mixed> $user */
    public static function add(int $id, string $who, array $user): void
    {
        $c = self::find($id);
        $who = strtolower(Text::line($who));
        $customer = Db::row('SELECT id, public_id FROM customers WHERE public_id = ? OR email = ? LIMIT 1', [$who, $who]) ?? throw new Refused(422, 'No customer has this e-mail or number.', ['who' => 'invalid']);
        if (self::put($id, (int) $customer['id'], 'admin')) {
            Audit::add($user, 'added to a group', $c['code'], "customer {$customer['public_id']}");
        }
    }

    /** @param array<string,mixed> $user */
    public static function remove(int $id, string $customer, array $user): void
    {
        $c = self::find($id);
        $row = Db::row('SELECT id, public_id FROM customers WHERE public_id = ?', [$customer]) ?? throw new Refused(404, 'There is no such customer.');
        if (Db::run('DELETE FROM cohort_members WHERE cohort_id = ? AND customer_id = ?', [$id, $row['id']])->rowCount() > 0) {
            Entitlements::changed((int) $row['id']);
            Audit::add($user, 'took out of a group', $c['code'], "customer {$row['public_id']}");
        }
    }

    /** @return list<array<string,mixed>> */
    public static function members(int $id, int $from = 0, int $most = 25): array
    {
        return Db::rows(
            'SELECT c.id, c.public_id, c.email, c.name, c.created_at AS since, m.source, m.created_at FROM cohort_members m JOIN customers c ON c.id = m.customer_id WHERE m.cohort_id = ? ORDER BY m.created_at DESC, c.id DESC LIMIT ? OFFSET ?',
            [$id, $most, $from],
        );
    }

    /** What stands beside a customer's name. @return list<string> */
    public static function badges(int $customer): array
    {
        return array_values(array_unique(array_column(Db::rows(
            "SELECT c.badge FROM cohort_members m JOIN cohorts c ON c.id = m.cohort_id WHERE m.customer_id = ? AND c.badge <> '' ORDER BY c.id",
            [$customer],
        ), 'badge')));
    }
}
