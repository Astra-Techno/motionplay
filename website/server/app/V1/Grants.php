<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Audit, Db, Refused, Text};

/** What the team gives to one customer or to a group, apart from any plan or payment. */
final class Grants
{
    /** What the team can give. `purchase` is not here: only a payment may make one, and there are none yet. */
    public const KINDS = [
        'early_access' => 'Early access', 'complimentary' => 'A present', 'promotional' => 'A promotion', 'founding' => 'For founding members',
    ];
    public const TYPES = ['game' => 'One game', 'all_games' => 'All games', 'feature' => 'A feature'];
    public const FEATURES = [Decide::COMMERCIAL => 'Commercial use'];

    /**
     * @param array{customer?:int,cohort?:int} $to one of the two
     * @param array<string,mixed> $in type, resource, kind, startsAt?, endsAt? (as 2027-01-01T10:00:00Z), note?
     * @param array<string,mixed> $user
     */
    public static function give(array $to, array $in, array $user): int
    {
        $no = static fn(string $field, string $why) => new Refused(422, $why, [$field => 'invalid']);
        $text = static fn(string $k): string => Text::line($in[$k] ?? '');
        [$type, $resource, $kind] = [$text('type'), $text('resource'), $text('kind')];
        isset(self::TYPES[$type]) || throw $no('type', 'Choose what to give.');
        isset(self::KINDS[$kind]) || throw $no('kind', 'Choose why it is given.');
        match ($type) {
            'game' => isset(Games::all()[$resource]) || throw $no('resource', 'Choose a game.'),
            'feature' => isset(self::FEATURES[$resource]) || throw $no('resource', 'Choose a feature.'),
            'all_games' => $resource = '',
        };
        if ($kind === 'early_access' && $type === 'feature') {
            throw $no('kind', 'Early access is for games only.');
        }
        $when = static fn(string $k): ?string => ($in[$k] ?? null) === null ? null : (Id::when($in[$k]) ?? throw $no($k, 'That is no date.'));
        $starts = $when('startsAt') ?? Db::now();
        $ends = $when('endsAt');
        if ($ends !== null && ($ends <= $starts || $ends <= Db::now())) {
            throw $no('endsAt', 'It would be over already. Choose a later last day.');
        }
        if (mb_strlen($text('note')) > 200) {
            throw $no('note', 'The note can have 200 letters.');
        }
        return Db::together(static function () use ($to, $type, $resource, $kind, $starts, $ends, $text, $user): int {
            $about = self::about($to);
            $id = Db::insert('grants', [
                'customer_id' => $to['customer'] ?? null, 'cohort_id' => isset($to['customer']) ? null : $to['cohort'],
                'resource_type' => $type, 'resource_id' => $resource, 'kind' => $kind, 'source' => 'admin', 'note' => $text('note'),
                'made_by' => $user['id'] ?? null, 'starts_at' => $starts, 'ends_at' => $ends, 'created_at' => Db::now(),
            ]);
            self::raise($to);
            Audit::add($user, 'gave access', $about, "grant $id: $kind, $type" . ($resource !== '' ? " $resource" : '') . ", from $starts" . ($ends === null ? ', no end' : " to $ends") . ($text('note') === '' ? '' : '. ' . $text('note')));
            return $id;
        });
    }

    /** @param array<string,mixed> $user */
    public static function revoke(int $id, array $user, string $why = ''): void
    {
        Db::together(static function () use ($id, $user, $why): void {
            $g = Db::row('SELECT * FROM grants WHERE id = ? FOR UPDATE', [$id]) ?? throw new Refused(404, 'There is no such grant.');
            if ($g['revoked_at'] !== null) {
                return;
            }
            $to = $g['customer_id'] !== null ? ['customer' => (int) $g['customer_id']] : ['cohort' => (int) $g['cohort_id']];
            Db::update('grants', $id, ['revoked_at' => Db::now()]);
            self::raise($to);
            Audit::add($user, 'took access back', self::about($to), "grant $id: {$g['kind']}, {$g['resource_type']} {$g['resource_id']}" . ($why === '' ? '' : ". $why"));
        });
    }

    /** For the activity log: a number, never a name. @param array{customer?:int,cohort?:int} $to */
    private static function about(array $to): string
    {
        return isset($to['customer'])
            ? 'customer ' . (Db::value('SELECT public_id FROM customers WHERE id = ?', [$to['customer']]) ?? throw new Refused(404, 'There is no such customer.'))
            : 'group ' . Cohorts::find((int) ($to['cohort'] ?? 0))['code'];
    }

    /** @param array{customer?:int,cohort?:int} $to */
    private static function raise(array $to): void
    {
        isset($to['customer']) ? Entitlements::changed($to['customer']) : Entitlements::changedCohort($to['cohort']);
    }

    /** What one customer was given, also through groups, old ones too. @return list<array<string,mixed>> */
    public static function ofCustomer(int $customer): array
    {
        return Db::rows(
            'SELECT g.*, NULL AS cohort, u.name AS who FROM grants g LEFT JOIN users u ON u.id = g.made_by WHERE g.customer_id = ?
             UNION ALL
             SELECT g.*, c.name AS cohort, u.name AS who FROM cohort_members m JOIN grants g ON g.cohort_id = m.cohort_id JOIN cohorts c ON c.id = g.cohort_id
               LEFT JOIN users u ON u.id = g.made_by WHERE m.customer_id = ?
             ORDER BY id DESC',
            [$customer, $customer],
        );
    }

    /** @return list<array<string,mixed>> */
    public static function ofCohort(int $cohort): array
    {
        return Db::rows('SELECT g.*, u.name AS who FROM grants g LEFT JOIN users u ON u.id = g.made_by WHERE g.cohort_id = ? ORDER BY g.id DESC', [$cohort]);
    }

    /** What a decision needs to know of them. @return list<array<string,mixed>> */
    public static function facts(int $customer): array
    {
        return array_map(static fn($g) => [
            'type' => $g['resource_type'], 'resource' => $g['resource_id'], 'kind' => $g['kind'],
            'startsAt' => Id::time($g['starts_at']), 'endsAt' => Id::time($g['ends_at']), 'revokedAt' => Id::time($g['revoked_at']),
        ], array_values(array_filter(self::ofCustomer($customer), static fn($g) => $g['revoked_at'] === null && ($g['ends_at'] === null || $g['ends_at'] > Db::now()))));
    }

    /** "All games", "Brain Jump", "Commercial use". @param array<string,mixed> $g */
    public static function words(array $g): string
    {
        return match ($g['resource_type']) {
            'game' => Games::all()[$g['resource_id']]['name'] ?? $g['resource_id'],
            'feature' => self::FEATURES[$g['resource_id']] ?? $g['resource_id'],
            default => 'All games',
        };
    }

    /** now, later, over or taken back. @param array<string,mixed> $g */
    public static function state(array $g): string
    {
        return match (true) {
            $g['revoked_at'] !== null => 'back',
            $g['ends_at'] !== null && $g['ends_at'] <= Db::now() => 'over',
            $g['starts_at'] > Db::now() => 'later',
            default => 'now',
        };
    }
}
