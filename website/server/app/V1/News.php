<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Db, Leads, Refused, Settings, Text};

/** Announcements inside the app and on the account pages. Nothing here is an e-mail. */
final class News
{
    public const KINDS = [
        'game' => 'New game', 'update' => 'Update', 'maintenance' => 'Maintenance', 'promotion' => 'Promotion',
        'subscription' => 'About plans', 'security' => 'Security',
    ];
    /** So many at once; more would be read by nobody. */
    private const MOST = 5;

    /** @return list<array{0:string,1:string,2:callable}> */
    public static function routes(): array
    {
        return [['GET', 'announcements', self::get(...)]];
    }

    /** @return array<string,mixed> */
    private static function get(): array
    {
        $session = Caller::session();
        $customer = $session !== null && $session['status'] === 'active'
            ? Db::row('SELECT id, marketing FROM customers WHERE id = ?', [$session['customer_id']]) : null;
        $who = ['version' => Caller::$version, 'device' => Caller::$device, 'lang' => Caller::$lang, 'cohorts' => [], 'plans' => [], 'marketing' => $customer['marketing'] ?? null];
        if ($customer !== null) {
            $who['cohorts'] = array_column(Db::rows('SELECT c.code FROM cohort_members m JOIN cohorts c ON c.id = m.cohort_id WHERE m.customer_id = ?', [$customer['id']]), 'code');
            $who['plans'] = array_column(Db::rows(
                "SELECT p.code FROM customer_plans h JOIN plans p ON p.id = h.plan_id
                 WHERE h.customer_id = ? AND h.state = 'active' AND h.starts_at <= ? AND (h.ends_at IS NULL OR h.ends_at > ?)",
                [$customer['id'], Db::now(), Db::now()],
            ), 'code');
        }
        $plans = json_decode((string) Db::value('SELECT value FROM app_config ORDER BY version DESC LIMIT 1'), true)['subscription_enabled'] ?? false;
        $out = [];
        foreach (Db::rows(
            'SELECT * FROM announcements WHERE enabled = 1 AND starts_at <= ? AND (ends_at IS NULL OR ends_at > ?) ORDER BY critical DESC, starts_at DESC, id DESC LIMIT 200',
            [Db::now(), Db::now()],
        ) as $r) {
            // Nobody hears about plans while there are none to have.
            if (($r['kind'] === 'subscription' && $plans !== true) || !self::isFor($r, $who)) {
                continue;
            }
            $out[] = self::shown($r, $who['lang']);
            if (count($out) === self::MOST) {
                break;
            }
        }
        return ['items' => $out];
    }

    /**
     * Is this one for them? An empty list means everybody.
     * @param array<string,mixed> $r an announcement
     * @param array{version:string,device:string,lang:string,cohorts:list<string>,plans:list<string>,marketing:mixed} $who
     */
    public static function isFor(array $r, array $who): bool
    {
        if ($r['kind'] === 'promotion' && $who['marketing'] !== null && (int) $who['marketing'] === 0) {
            return false;
        }
        $a = self::audience($r['audience']);
        [$from, $to, $has] = [$a['versions']['from'], $a['versions']['to'], $who['version']];
        // Without a version it is a browser or a test build, which are as new as can be.
        if (($from !== '' && $has !== '' && version_compare($has, $from, '<')) || ($to !== '' && ($has === '' || version_compare($has, $to, '>')))) {
            return false;
        }
        return ($a['devices'] === [] || in_array($who['device'], $a['devices'], true))
            && ($a['langs'] === [] || in_array($who['lang'], $a['langs'], true))
            && ($a['cohorts'] === [] || array_intersect($a['cohorts'], $who['cohorts']) !== [])
            && ($a['plans'] === [] || array_intersect($a['plans'], $who['plans']) !== []);
    }

    /** Whom it is for, with every part there. @return array{versions:array{from:string,to:string},devices:list<string>,langs:list<string>,cohorts:list<string>,plans:list<string>} */
    public static function audience(string $json): array
    {
        $a = json_decode($json, true) ?: [];
        return [
            'versions' => ['from' => (string) ($a['versions']['from'] ?? ''), 'to' => (string) ($a['versions']['to'] ?? '')],
            'devices' => $a['devices'] ?? [], 'langs' => $a['langs'] ?? [], 'cohorts' => $a['cohorts'] ?? [], 'plans' => $a['plans'] ?? [],
        ];
    }

    /** In one language; English where the Tamil is missing. @param array<string,mixed> $r @return array<string,mixed> */
    public static function shown(array $r, string $lang): array
    {
        $in = static fn(string $what): string => $lang === 'ta' && $r["{$what}_ta"] !== '' ? $r["{$what}_ta"] : $r["{$what}_en"];
        return [
            'id' => $r['public_id'], 'kind' => $r['kind'], 'title' => $in('title'), 'words' => $in('words'), 'critical' => (bool) $r['critical'],
            'startsAt' => Id::time($r['starts_at']), 'endsAt' => Id::time($r['ends_at']),
        ];
    }

    /** Writes a new one (id null) or changes one. The caller has read and checked the row. @param array<string,mixed> $row */
    public static function save(?int $id, array $row, int $by): int
    {
        if ($id === null) {
            return Db::insert('announcements', $row + ['public_id' => Id::make(), 'made_by' => $by, 'created_at' => Db::now(), 'updated_at' => Db::now()]);
        }
        Db::update('announcements', $id, $row + ['updated_at' => Db::now()]);
        return $id;
    }

    /**
     * What was typed in the dashboard, as the table wants it.
     * @param array<string,mixed> $in
     * @return array<string,mixed>
     */
    public static function read(array $in): array
    {
        $no = static fn(string $why): Refused => new Refused(422, $why);
        $line = static fn(string $k): string => Text::line($in[$k] ?? '');
        $row = [
            'kind' => $line('kind'), 'title_en' => $line('title_en'), 'title_ta' => $line('title_ta'),
            'words_en' => Text::lines($in['words_en'] ?? ''), 'words_ta' => Text::lines($in['words_ta'] ?? ''),
            'critical' => (int) ($line('critical') === '1'), 'enabled' => (int) ($line('enabled') === '1'),
        ];
        isset(self::KINDS[$row['kind']]) || throw $no('Choose a kind.');
        $row['title_en'] !== '' && $row['words_en'] !== '' || throw $no('Write the title and the words in English.');
        ($row['title_ta'] === '') === ($row['words_ta'] === '') || throw $no('Write both the title and the words in Tamil, or neither.');
        foreach (['title_en' => 80, 'title_ta' => 160, 'words_en' => 400, 'words_ta' => 800] as $k => $most) {
            mb_strlen($row[$k]) <= $most || throw $no('The ' . (str_starts_with($k, 'title') ? 'title' : 'text') . " can have $most letters.");
        }
        $versions = [];
        foreach (['from', 'to'] as $k) {
            $v = $line("version_$k");
            $v === '' || preg_match('/^\d{1,4}(\.\d{1,5}){1,2}$/D', $v) || throw $no('A version looks like 1.4.');
            $versions[$k] = $v;
        }
        $versions['from'] === '' || $versions['to'] === '' || version_compare($versions['from'], $versions['to'], '<=') || throw $no('The first version is newer than the last one.');
        $pick = static function (string $k, array $of) use ($in, $no): array {
            $chosen = is_array($in[$k] ?? null) ? $in[$k] : [];
            // Left out silently, an empty list would mean everybody.
            return array_diff(array_filter($chosen, is_string(...)), $of) === [] && count(array_filter($chosen, is_string(...))) === count($chosen)
                ? array_values(array_intersect($of, $chosen)) : throw $no('One of the groups or plans is not there any more. Take it out.');
        };
        $row['audience'] = (string) json_encode([
            'versions' => $versions, 'devices' => $pick('devices', Caller::KINDS), 'langs' => $pick('langs', ['en', 'ta']),
            'cohorts' => $pick('cohorts', array_column(Db::rows('SELECT code FROM cohorts'), 'code')),
            'plans' => $pick('plans', array_column(Db::rows('SELECT code FROM plans'), 'code')),
        ]);
        $row['starts_at'] = self::moment($line('from_day'), $line('from_time')) ?? Db::now();
        $row['ends_at'] = self::moment($line('to_day'), $line('to_time'));
        $row['ends_at'] === null || $row['ends_at'] > $row['starts_at'] || throw $no('It ends before it starts.');
        return $row;
    }

    /** A day and a time in the owner's zone, in UTC, or null when no day is given. */
    private static function moment(string $day, string $time): ?string
    {
        if ($day === '') {
            return null;
        }
        if (Leads::day($day) === null || ($time !== '' && !preg_match('/^([01]\d|2[0-3]):[0-5]\d$/D', $time))) {
            throw new Refused(422, 'That is no date or time.');
        }
        return (new \DateTimeImmutable("$day " . ($time ?: '00:00'), Settings::zone()))->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i:s');
    }
}
