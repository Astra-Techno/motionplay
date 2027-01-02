<?php
declare(strict_types=1);

namespace Site\Desk;

use Site\{Admin, Db, Refused, Settings, Text, View};
use Site\Seo\{Build, IndexNow, Live, Release, Review, Rules, Store, Values};

/**
 * The dashboard's area for search engines: titles, descriptions, pictures for link cards, redirects, codes, and what
 * robots may read. Everything is saved first and goes online with one button; the words of the pages are in the code.
 */
final class Search
{
    public const PAGES = [
        'search' => 'settings', 'search-pages' => 'settings', 'search-page' => 'settings', 'search-guides' => 'settings',
        'search-redirects' => 'settings', 'search-engines' => 'settings', 'search-history' => 'settings',
    ];
    public const ACTIONS = [
        'search-page-save' => 'settings', 'search-redirect-add' => 'settings', 'search-redirect-remove' => 'settings', 'search-engines-save' => 'settings',
        'search-publish' => 'settings', 'search-discard' => 'settings', 'search-back' => 'settings', 'search-tell' => 'settings',
    ];
    public const SAID = [
        'search-saved' => 'Saved, and not online yet.', 'search-same' => 'Nothing was different, so nothing was saved.',
        'search-published' => 'Published. Visitors and search engines get it from now on.', 'search-discarded' => 'The saved changes are thrown away. The website stays as it is.',
        'search-back' => 'Published: the earlier version holds again, as a new one.', 'search-told' => 'The search engines have been told.',
    ];
    public const MENU = [['search', 'Search', 'search', 'settings']];
    public const UNDER = [
        'search-pages' => 'search', 'search-page' => 'search', 'search-guides' => 'search', 'search-redirects' => 'search', 'search-engines' => 'search', 'search-history' => 'search',
    ];
    /** The pages that stand together, above each of them. */
    public const TABS = [
        'search' => 'Overview', 'search-pages' => 'Pages', 'search-guides' => 'Guides and questions', 'search-redirects' => 'Redirects', 'search-engines' => 'Search engines', 'search-history' => 'History',
    ];
    public const KINDS = ['page' => 'Pages', 'game' => 'Games', 'guide' => 'Guides', 'faq' => 'Questions', 'legal' => 'Legal pages'];
    public const ROBOTS = ['allow' => 'May read the website', 'block' => 'Are asked to stay away'];
    private const SIZE = 30;

    /** What is wrong with which field of the form that was just sent. @var array<string,string> */
    private static array $wrong = [];

    /** @param array<string,mixed> $q @param array<string,mixed> $user @return array<string,mixed> */
    public static function data(string $p, array $q, array $user): array
    {
        $build = Build::load();
        $draft = Store::draft($build);
        $live = Store::published();
        $all = ['build' => $build, 'draft' => $draft, 'live' => $live, 'open' => Values::changes($live, $draft, $build), 'wrong' => self::$wrong, 'typed' => View::$typed];
        if ($build === null) {
            // Every tab says the same then.
            return $all + ['missing' => true];
        }
        return $all + ['missing' => false] + match ($p) {
            'search' => self::overview($build, $draft, $live),
            'search-pages' => self::pages($build, $draft, $live, $q),
            'search-page' => self::page($build, $draft, $q),
            'search-guides' => self::guides($build, $draft),
            'search-redirects' => [],
            'search-engines' => ['told' => (array) Store::get(Store::TOLD), 'changed' => $live['indexNow'] ? IndexNow::changed($build, $live, (array) (((array) Store::get(Store::TOLD))['marks'] ?? [])) : []],
            'search-history' => ['past' => Store::past(), 'ask' => (View::$typed['do'] ?? '') === 'search-back' ? (int) Text::line(View::$typed['n'] ?? '') : 0],
        };
    }

    /** @param array<string,mixed> $draft @param array<string,mixed> $live @return array<string,mixed> */
    private static function overview(Build $build, array $draft, array $live): array
    {
        $web = Release::web();
        $publisher = Release::publisher($build);
        $map = is_file("$web/sitemap.xml") ? (string) file_get_contents("$web/sitemap.xml") : '';
        $past = Store::past();
        return [
            'stands' => $publisher->stands($live), 'began' => Store::began(), 'shut' => $publisher->shut(), 'last' => $past[0] ?? null,
            'review' => Review::kept($build, $draft, $web, Settings::today(), Live::folder()),
            'map' => ['there' => $map !== '', 'pages' => substr_count($map, '<loc>'), 'last' => preg_match_all('#<lastmod>(\d{4}-\d\d-\d\d)</lastmod>#', $map, $m) ? max($m[1]) : null],
            'old' => count(array_filter($build->pages(), static fn($p) => isset($p['reviewed']) && $p['lang'] === 'en' && Review::days($p['reviewed'], Settings::today()) > Review::OLD_DAYS)),
        ];
    }

    /** One line for each page, in all languages together. @param array<string,mixed> $draft @param array<string,mixed> $live @param array<string,mixed> $q @return array<string,mixed> */
    private static function pages(Build $build, array $draft, array $live, array $q): array
    {
        $find = mb_strtolower(Text::line($q['find'] ?? ''));
        $kind = is_string($q['kind'] ?? null) && isset(self::KINDS[$q['kind']]) ? $q['kind'] : '';
        $show = in_array($q['show'] ?? '', ['own', 'hidden'], true) ? $q['show'] : '';
        $rows = [];
        foreach ($build->groups() as $group => $paths) {
            $first = $build->page($paths[0]);
            $row = ['group' => $group, 'name' => Build::name($first), 'kind' => $first['kind'], 'open' => $first['open'], 'titles' => [], 'own' => false, 'hidden' => [], 'waits' => false];
            $words = mb_strtolower($row['name'] . ' ' . $group);
            foreach ($paths as $path) {
                $p = $build->page($path);
                $set = $draft['pages'][$path] ?? [];
                $row['titles'][$p['lang']] = $set['title'] ?? $p['title'];
                $row['own'] = $row['own'] || $set !== [];
                $row['waits'] = $row['waits'] || $set !== ($live['pages'][$path] ?? []);
                if (!empty($set['hidden'])) {
                    $row['hidden'][] = Values::LANGS[$p['lang']];
                }
                $words .= ' ' . mb_strtolower($row['titles'][$p['lang']] . ' ' . ($set['about'] ?? $p['about']));
            }
            if (($kind === '' || $kind === $row['kind']) && ($find === '' || str_contains($words, $find)) && ($show === '' || ($show === 'own' ? $row['own'] : $row['hidden'] !== [] || !$row['open']))) {
                $rows[] = $row;
            }
        }
        $n = min(max(1, (int) (is_scalar($q['n'] ?? null) ? $q['n'] : 1)), max(1, (int) ceil(count($rows) / self::SIZE)));
        return ['filter' => array_filter(['find' => $find === '' ? '' : Text::line($q['find']), 'kind' => $kind, 'show' => $show]), 'n' => $n, 'size' => self::SIZE, 'total' => count($rows), 'list' => array_slice($rows, ($n - 1) * self::SIZE, self::SIZE)];
    }

    /** @param array<string,mixed> $draft @param array<string,mixed> $q @return array<string,mixed> */
    private static function page(Build $build, array $draft, array $q): array
    {
        $group = is_string($q['at'] ?? null) && $q['at'] !== '' ? $q['at'] : '/';
        $paths = self::group($build, $group);
        if ((View::$typed['stamp'] ?? self::stamp($draft, $paths)) !== self::stamp($draft, $paths)) {
            // Somebody else was faster: show theirs, not what was typed over the old one.
            View::$typed = [];
        }
        $langs = [];
        foreach ($paths as $lang => $path) {
            $p = $build->page($path);
            $set = $draft['pages'][$path] ?? [];
            $sent = (View::$typed['do'] ?? '') === 'search-page-save';
            $is = ['found' => $sent ? isset(View::$typed["$lang-found"]) : empty($set['hidden'])];
            foreach (array_keys(Values::FIELDS) as $k) {
                $is[$k] = $sent && is_string(View::$typed["$lang-$k"] ?? null) ? View::$typed["$lang-$k"] : ($set[$k] ?? '');
            }
            $langs[$lang] = ['path' => $path, 'page' => $p, 'is' => $is, 'pictures' => $build->pictures($lang)];
        }
        $first = $build->page($paths['en'] ?? reset($paths));
        return ['group' => $group, 'name' => Build::name($first), 'kind' => $first['kind'], 'source' => $first['source'] ?? null, 'langs' => $langs, 'stamp' => self::stamp($draft, $paths)];
    }

    /** @return array<string,string> language => address, only of pages that the website itself lets be found */
    private static function group(Build $build, string $group): array
    {
        $paths = $build->group($group);
        $one = $paths === [] ? null : $build->page(reset($paths));
        if ($one === null) {
            throw new Refused(404, 'There is no such page.');
        }
        return $one['open'] ? $paths : throw new Refused(404, 'This page is kept out of search by the website itself: it is only for the device or the person that opens it.');
    }

    /** So that two people cannot write over each other unseen. @param array<string,mixed> $draft @param array<string,string> $paths */
    private static function stamp(array $draft, array $paths): string
    {
        return substr(hash('sha256', (string) json_encode(array_intersect_key($draft['pages'], array_flip($paths)))), 0, 16);
    }

    /** @param array<string,mixed> $draft @return array<string,mixed> */
    private static function guides(Build $build, array $draft): array
    {
        $guides = $asked = [];
        foreach ($build->groups() as $group => $paths) {
            $en = $build->page($build->group($group)['en'] ?? $paths[0]);
            if ($en['kind'] === 'guide') {
                $guides[] = ['group' => $group, 'name' => $en['h1'][0] ?? Build::name($en), 'reviewed' => $en['reviewed'], 'days' => Review::days($en['reviewed'], Settings::today()), 'source' => $en['source'],
                    'words' => array_combine(array_map(static fn($p) => $build->page($p)['lang'], $paths), array_map(static fn($p) => $build->page($p)['words'], $paths))];
            }
            if (isset($en['questions'])) {
                $asked[] = ['group' => $group, 'name' => Build::name($en), 'kind' => $en['kind'], 'questions' => $en['questions'], 'source' => $en['source'] ?? null];
            }
        }
        usort($asked, static fn($a, $b) => count($b['questions']) <=> count($a['questions']));
        return ['guides' => $guides, 'asked' => $asked];
    }

    /** What stands under a field. admin.js writes the same while somebody types. */
    public static function counted(string $kind, string $text): string
    {
        [$least, $from, $to, $most] = Rules::LENGTH[$kind];
        return Rules::length($text) . " letters. $from to $to is good, $least to $most is possible.";
    }

    /** @param array<string,mixed> $user @param array<string,mixed> $in @param array<string,mixed> $q */
    public static function run(string $do, array $user, array $in, array $q): void
    {
        $line = static fn(string $k): string => Text::line($in[$k] ?? '');
        switch ($do) {
            case 'search-page-save':
                $done = self::savePage($user, $in, $line('at'), $line('stamp'));
                Admin::go('search-page', ['at' => $line('at'), 'said' => $done ? 'search-saved' : 'search-same']);
                return;

            case 'search-redirect-add':
                $build = Release::build();
                Release::save($user, 'redirect', static function (array $v) use ($in, $build): array {
                    $v['redirects'][] = self::fields(static fn() => Rules::redirect($in, $v['redirects'], $build, Release::web()));
                    return $v;
                });
                Admin::go('search-redirects', ['said' => 'search-saved']);
                return;
            case 'search-redirect-remove':
                Release::save($user, 'redirect', static function (array $v) use ($line): array {
                    $v['redirects'] = array_values(array_filter($v['redirects'], static fn($r) => $r['from'] !== $line('from')));
                    return $v;
                });
                Admin::go('search-redirects', ['said' => 'search-saved']);
                return;

            case 'search-engines-save':
                $done = Release::save($user, 'search engines', static fn(array $v): array => self::engines($v, $in));
                Admin::go('search-engines', ['said' => $done ? 'search-saved' : 'search-same']);
                return;
            case 'search-tell':
                Release::tell($user);
                Admin::go('search-engines', ['said' => 'search-told']);
                return;

            case 'search-publish':
                Release::publish($user);
                Admin::go('search', ['said' => 'search-published']);
                return;
            case 'search-discard':
                Release::discard($user);
                Admin::go('search', ['said' => 'search-discarded']);
                return;
            case 'search-back':
                $open = Values::changes(Store::published(), Store::draft(Build::load()));
                if ($open !== [] && ($in['sure'] ?? '') !== '1') {
                    throw new Refused(422, 'Something is saved and not online yet. Going back throws it away: tick the box beside the version if that is right.');
                }
                Release::publish($user, (int) $line('n'));
                Admin::go('search-history', ['said' => 'search-back']);
                return;
        }
    }

    /** @param array<string,mixed> $user @param array<string,mixed> $in */
    private static function savePage(array $user, array $in, string $group, string $stamp): bool
    {
        $build = Release::build();
        $paths = self::group($build, $group);
        return Release::save($user, $group, static function (array $v) use ($in, $paths, $build, $stamp): array {
            if (!hash_equals(self::stamp($v, $paths), $stamp)) {
                throw new Refused(422, 'Somebody else has changed this page meanwhile. Here is theirs: type yours once more.');
            }
            $wrong = [];
            foreach ($paths as $lang => $path) {
                $set = [];
                foreach (Values::FIELDS as $k => $words) {
                    $raw = $in["$lang-$k"] ?? '';
                    try {
                        $set[$k] = $k === 'image' ? Rules::image($raw, $lang, $build) : Rules::words($k, $raw);
                    } catch (Refused $e) {
                        $wrong["$lang-$k"] = $e->getMessage();
                    }
                    // The website's own words typed once more are no change.
                    if (($set[$k] ?? '') === $build->page($path)[$k]) {
                        $set[$k] = '';
                    }
                }
                $set = array_filter($set, static fn($x) => $x !== '') + (($in["$lang-found"] ?? '') === '1' ? [] : ['hidden' => true]);
                $v['pages'][$path] = $set;
            }
            foreach ($paths as $lang => $path) {
                foreach (Rules::page($path, $v['pages'][$path], $v, $build) as $k => $why) {
                    $wrong["$lang-" . ($k === 'hidden' ? 'found' : $k)] ??= $why;
                }
            }
            return $wrong === [] ? $v : self::refuse($wrong);
        });
    }

    /** @param array<string,mixed> $v @param array<string,mixed> $in @return array<string,mixed> */
    private static function engines(array $v, array $in): array
    {
        $wrong = [];
        foreach (array_keys(Values::CODES) as $k) {
            try {
                $v[$k] = Rules::code($k, $in[$k] ?? '');
            } catch (Refused $e) {
                $wrong[$k] = $e->getMessage();
            }
        }
        $training = Text::line($in['training'] ?? '');
        isset(self::ROBOTS[$training]) || $wrong['training'] = 'choose one of the two.';
        // As the website has it anyway: nothing of our own to keep.
        $v['training'] = $training === Release::build()->is['training'] ? '' : $training;
        $v['indexNow'] = ($in['indexNow'] ?? '') === '1';
        if ($v['indexNow'] && $v['key'] === '') {
            $v['key'] = bin2hex(random_bytes(16));
        }
        return $wrong === [] ? $v : self::refuse($wrong);
    }

    /** @template T @param callable():T $do @return T */
    private static function fields(callable $do): mixed
    {
        try {
            return $do();
        } catch (Refused $e) {
            self::$wrong = $e->fields;
            throw $e;
        }
    }

    /** @param array<string,string> $wrong */
    private static function refuse(array $wrong): never
    {
        self::$wrong = $wrong;
        $n = count($wrong);
        throw new Refused(422, 'Nothing was saved. ' . ($n === 1 ? 'One field is not right; it says why.' : "$n fields are not right; each says why."), $wrong);
    }
}
