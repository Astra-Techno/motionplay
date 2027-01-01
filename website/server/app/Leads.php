<?php
declare(strict_types=1);

namespace Site;

/** Enquiries as the team works with them. Every read goes through `mine`, which knows who may see what. */
final class Leads
{
    public const PAGE = 25;

    /**
     * The part of a WHERE that keeps a team member to their own enquiries.
     * @param array<string,mixed> $user
     * @return array{0:string,1:list<mixed>}
     */
    public static function mine(array $user, string $table = 'e'): array
    {
        return Auth::may($user, 'all') ? ['1 = 1', []] : ["$table.owner_id = ?", [(int) $user['id']]];
    }

    /**
     * One enquiry, or 404, also when it is there but not theirs: the answer tells nothing.
     * @param array<string,mixed> $user
     * @return array<string,mixed>
     */
    public static function find(int $id, array $user, bool $lock = false): array
    {
        [$where, $values] = self::mine($user);
        return Db::row(
            "SELECT e.*, u.name AS owner FROM enquiries e LEFT JOIN users u ON u.id = e.owner_id WHERE e.id = ? AND $where"
                . ($lock ? ' FOR UPDATE' : ''),
            [$id, ...$values],
        ) ?? throw new Refused(404, 'There is no such enquiry, or it is not given to you.');
    }

    /**
     * @param array<string,mixed> $q what the list's form sends
     * @param array<string,mixed> $user
     * @return array{0:string,1:list<mixed>}
     */
    public static function filter(array $q, array $user): array
    {
        [$first, $values] = self::mine($user);
        $where = [$first];
        $text = static fn(string $k): string => Text::line($q[$k] ?? '');

        $where[] = $text('show') === 'spam' ? 'e.spam = 1' : 'e.spam = 0';
        if (($find = mb_substr($text('find'), 0, 80)) !== '') {
            $like = '%' . addcslashes($find, '%_\\') . '%';
            $any = ['CONVERT(e.reference USING utf8mb4) LIKE ?', 'e.name LIKE ?', 'e.company LIKE ?', 'e.email LIKE ?', 'e.city LIKE ?', 'e.region LIKE ?'];
            array_push($values, $like, $like, $like, $like, $like, $like);
            // A phone number however it was written.
            if (strlen($digits = (string) preg_replace('/\D/', '', $find)) >= 4) {
                $any[] = "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(e.phone, ' ', ''), '-', ''), '(', ''), ')', ''), '+', '') LIKE ?";
                $values[] = "%$digits%";
            }
            $where[] = '(' . implode(' OR ', $any) . ')';
        }
        if (($stage = $text('stage')) === 'open') {
            $where[] = "e.stage NOT IN ('won', 'lost')";
        } elseif (isset(Labels::STAGES[$stage])) {
            $where[] = 'e.stage = ?';
            $values[] = $stage;
        }
        foreach (['category', 'solution', 'setup', 'country'] as $k) {
            if ($text($k) !== '') {
                $where[] = "e.$k = ?";
                $values[] = $text($k);
            }
        }
        if (($form = $text('form')) === 'quick') {
            $where[] = "e.form IN ('quick', 'added')";
        } elseif ($form === 'full') {
            $where[] = "e.form = 'full'";
        }
        if (($owner = $text('owner')) === 'none') {
            $where[] = 'e.owner_id IS NULL';
        } elseif (ctype_digit($owner)) {
            $where[] = 'e.owner_id = ?';
            $values[] = (int) $owner;
        }
        if ($text('due') === '1') {
            $where[] = "e.follow_up_on <= ? AND e.stage NOT IN ('won', 'lost')";
            $values[] = Settings::today();
        }
        foreach (['from' => ['>=', 0], 'to' => ['<', 1]] as $k => [$sign, $days]) {
            if ($day = self::day($q[$k] ?? '')) {
                $where[] = "e.created_at $sign ?";
                $values[] = self::utc($day, $days);
            }
        }
        return [implode(' AND ', $where), $values];
    }

    /** A date as a form sends it, or null. */
    public static function day(mixed $v): ?string
    {
        // The shape first: what is no text at all (a zero byte) would stop the function itself.
        $d = is_string($v) && preg_match('/^\d{4}-\d\d-\d\d$/D', $v) ? \DateTimeImmutable::createFromFormat('!Y-m-d', $v) : false;
        return $d && $d->format('Y-m-d') === $v && (int) $d->format('Y') >= 2000 && (int) $d->format('Y') < 2100 ? $v : null;
    }

    /** The first moment of a day of the owner's, in UTC. */
    public static function utc(string $day, int $plus = 0): string
    {
        return (new \DateTimeImmutable("$day 00:00:00", Settings::zone()))->modify("+$plus days")
            ->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i:s');
    }

    /** Adds a line to what happened. */
    public static function note(int $id, ?int $user, string $kind, string $words): void
    {
        Db::insert('enquiry_events', [
            'enquiry_id' => $id, 'user_id' => $user, 'kind' => $kind, 'words' => $words, 'created_at' => Db::now(),
        ]);
        Db::run('UPDATE enquiries SET updated_at = ? WHERE id = ?', [Db::now(), $id]);
    }

    /** @param array<string,mixed> $lead @param array<string,mixed> $user */
    public static function stage(array $lead, array $user, string $stage, string $why = ''): void
    {
        if (!isset(Labels::STAGES[$stage])) {
            throw new Refused(422, 'Choose a stage.');
        }
        if ($stage === 'lost' && $why === '') {
            throw new Refused(422, 'Write in a few words why it was lost.');
        }
        $why = mb_substr($why, 0, 200);
        if ($stage === $lead['stage'] && ($stage !== 'lost' || $why === $lead['lost_reason'])) {
            return;
        }
        $set = ['stage' => $stage, 'lost_reason' => $stage === 'lost' ? $why : ''];
        if (!in_array($stage, Labels::OPEN, true)) {
            $set['follow_up_on'] = null;
        }
        Db::update('enquiries', (int) $lead['id'], $set);
        self::note(
            (int) $lead['id'],
            (int) $user['id'],
            'stage',
            ($stage === $lead['stage'] ? '' : Labels::stage($lead['stage']) . ' → ') . Labels::stage($stage) . ($stage === 'lost' ? ": $why" : ''),
        );
    }

    /** Only forward: a demo for somebody in negotiation does not send them back. @param array<string,mixed> $lead @param array<string,mixed> $user */
    public static function atLeast(array $lead, array $user, string $stage): void
    {
        $order = array_keys(Labels::STAGES);
        if (array_search($lead['stage'], $order, true) < array_search($stage, $order, true)) {
            self::stage($lead, $user, $stage);
        }
    }

    /** @param array<string,mixed> $lead @param array<string,mixed> $user */
    public static function followUp(array $lead, array $user, ?string $day): void
    {
        if ($day === $lead['follow_up_on']) {
            return;
        }
        Db::update('enquiries', (int) $lead['id'], ['follow_up_on' => $day]);
        self::note((int) $lead['id'], (int) $user['id'], 'follow_up', $day === null
            ? 'Follow-up date removed'
            : 'Follow up on ' . date('j M Y', strtotime($day)));
    }
}
