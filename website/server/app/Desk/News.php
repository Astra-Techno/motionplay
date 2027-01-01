<?php
declare(strict_types=1);

namespace Site\Desk;

use Site\{Admin, Audit, Contract, Db, Refused, Settings, V1, View};

/** Writing announcements for the app and the account pages. Nothing here is an e-mail. */
final class News
{
    public const PAGES = ['news' => 'news', 'news-item' => 'news'];
    public const ACTIONS = ['news-save' => 'news', 'news-look' => 'news', 'news-on' => 'news'];
    public const SAID = ['news-saved' => 'Saved.', 'news-on' => 'It is switched on.', 'news-off' => 'It is switched off. Nobody gets it any more.'];
    public const MENU = [['news', 'Announcements', 'bell', 'news']];
    public const UNDER = ['news-item' => 'news'];

    /** @param array<string,mixed> $q @param array<string,mixed> $user @return array<string,mixed> */
    public static function data(string $p, array $q, array $user): array
    {
        if ($p === 'news') {
            $n = max(1, (int) (is_scalar($q['n'] ?? null) ? $q['n'] : 1));
            return [
                'n' => $n, 'total' => (int) Db::value('SELECT COUNT(*) FROM announcements'),
                'list' => Db::rows('SELECT * FROM announcements ORDER BY id DESC LIMIT 50 OFFSET ' . 50 * ($n - 1)),
            ];
        }
        $item = isset($q['id']) ? self::find($q['id']) : null;
        return [
            'item' => $item,
            'now' => self::typed($item),
            'devices' => Contract::file('devices')['kinds'],
            'cohorts' => array_column(Db::rows('SELECT code, name FROM cohorts ORDER BY name'), 'name', 'code'),
            'plans' => array_column(Db::rows('SELECT code, name FROM plans ORDER BY id'), 'name', 'code'),
        ];
    }

    /** @return array<string,mixed> */
    private static function find(mixed $id): array
    {
        return Db::row('SELECT * FROM announcements WHERE id = ?', [is_scalar($id) ? (int) $id : 0]) ?? throw new Refused(404, 'There is no such announcement.');
    }

    /** What the form shows: what was just typed, or what is kept. @param array<string,mixed>|null $item @return array<string,mixed> */
    private static function typed(?array $item): array
    {
        $a = V1\News::audience($item['audience'] ?? '{}');
        $time = static fn(?string $at, string $form): string => $at === null ? '' : Settings::time($at, $form);
        $start = $item['starts_at'] ?? Db::now();
        $kept = [
            'version_from' => $a['versions']['from'], 'version_to' => $a['versions']['to'],
            'from_day' => $time($start, 'Y-m-d'), 'from_time' => $time($start, 'H:i'),
            'to_day' => $time($item['ends_at'] ?? null, 'Y-m-d'), 'to_time' => $time($item['ends_at'] ?? null, 'H:i'),
        ] + array_diff_key($a, ['versions' => 1]) + ($item ?? ['kind' => 'game', 'title_en' => '', 'title_ta' => '', 'words_en' => '', 'words_ta' => '', 'critical' => 0, 'enabled' => 0]);
        if (!isset(View::$typed['kind'])) {
            return $kept;
        }
        // A box that is not ticked is not sent at all.
        $out = array_filter(View::$typed, is_string(...)) + ['critical' => '', 'enabled' => ''] + $kept;
        foreach (['devices', 'langs', 'cohorts', 'plans'] as $k) {
            $out[$k] = is_array(View::$typed[$k] ?? null) ? array_filter(View::$typed[$k], is_string(...)) : [];
        }
        return $out;
    }

    /** @param array<string,mixed> $user @param array<string,mixed> $in @param array<string,mixed> $q */
    public static function run(string $do, array $user, array $in, array $q): void
    {
        $item = ($in['id'] ?? '') === '' ? null : self::find($in['id']);
        if ($do === 'news-on') {
            $item ??= throw new Refused(404, 'There is no such announcement.');
            $on = ($in['on'] ?? '') === '1';
            Db::update('announcements', (int) $item['id'], ['enabled' => (int) $on, 'updated_at' => Db::now()]);
            Audit::add($user, $on ? 'announcement on' : 'announcement off', "Announcement {$item['id']}", $item['title_en']);
            Admin::go('news', ['said' => $on ? 'news-on' : 'news-off']);
            return;
        }
        $row = V1\News::read($in);
        if ($do === 'news-look') {
            // Nothing is kept: the same page again, with what was typed and how it will look.
            View::$typed = $in;
            Admin::showMade('news-item', (string) json_encode($row, JSON_THROW_ON_ERROR));
            return;
        }
        $id = V1\News::save($item === null ? null : (int) $item['id'], $row, (int) $user['id']);
        Audit::add($user, $item === null ? 'announcement added' : 'announcement changed', "Announcement $id", $row['title_en'] . ($row['enabled'] ? ' (on)' : ' (off)'));
        Admin::go('news-item', ['id' => $id, 'said' => 'news-saved']);
    }

    /** Where it stands now. @param array<string,mixed> $r */
    public static function state(array $r): string
    {
        return match (true) {
            !$r['enabled'] => 'Off',
            $r['ends_at'] !== null && $r['ends_at'] <= Db::now() => 'Over',
            $r['starts_at'] > Db::now() => 'Waits for its day',
            default => 'On',
        };
    }

    /** Whom it is for, in words. @param array<string,mixed> $r */
    public static function whom(array $r): string
    {
        $a = V1\News::audience($r['audience']);
        [$from, $to] = [$a['versions']['from'], $a['versions']['to']];
        $kinds = Contract::file('devices')['kinds'];
        $out = array_filter([
            $from !== '' && $to !== '' ? "versions $from to $to" : ($from !== '' ? "version $from and newer" : ($to !== '' ? "version $to and older" : '')),
            implode(' or ', array_map(static fn(string $d): string => $kinds[$d] ?? $d, $a['devices'])),
            implode(' or ', array_map(static fn(string $l): string => $l === 'ta' ? 'Tamil' : 'English', $a['langs'])),
            $a['cohorts'] === [] ? '' : 'groups ' . implode(', ', $a['cohorts']),
            $a['plans'] === [] ? '' : 'plans ' . implode(', ', $a['plans']),
        ]);
        return $out === [] ? 'Everybody' : ucfirst(implode('; ', $out));
    }
}
