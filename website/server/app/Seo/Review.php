<?php
declare(strict_types=1);

namespace Site\Seo;

/**
 * Looks over every page with what is set for it: what is wrong, and what could be better. It reads what the build says
 * about the pages and, of the files, only those that the dashboard changed. Kept until the next build or change.
 */
final class Review
{
    public const OLD_DAYS = 180;
    private const FILE = 'review.json';
    /** Fewer words than this on a whole page. Tamil says the same in fewer, longer words. */
    private const THIN = ['en' => 120, 'ta' => 80];

    /**
     * @param array<string,mixed> $values published or saved @param string $today such as 2027-01-31
     * @return list<array{at:string,bad:bool,what:string,words:string}> at: an address, `redirects` or `engines`
     */
    public static function look(Build $build, array $values, string $web, string $today): array
    {
        $out = [];
        $say = static function (string $at, bool $bad, string $what, string $words) use (&$out): void {
            $out[] = ['at' => $at, 'bad' => $bad, 'what' => $what, 'words' => $words];
        };
        foreach (Rules::all($values, $build, $web) as [$at, $words]) {
            $say($at, true, 'Set here', $words);
        }
        $same = ['title' => [], 'about' => []];
        foreach ($build->pages() as $path => $p) {
            $set = $values['pages'][$path] ?? [];
            if (!$p['open'] || !empty($set['hidden'])) {
                continue;
            }
            foreach (['title' => 'Title', 'about' => 'Description'] as $k => $name) {
                $text = $set[$k] ?? $p[$k];
                // What is set here was checked above; the website's own words only get a hint.
                if (($hint = Rules::hint($k, $text, $p['lang'])) !== null) {
                    $say($path, false, $name, $hint);
                }
                $same[$k][$p['lang'] . mb_strtolower($text)][] = $path;
            }
            if (count($p['h1']) !== 1) {
                $say($path, true, 'Heading', $p['h1'] === [] ? 'no main heading' : count($p['h1']) . ' main headings');
            }
            if ($p['bare'] > 0) {
                $say($path, true, 'Pictures', $p['bare'] . ' without a description for people who cannot see them');
            }
            if ($p['linked'] === 0) {
                $say($path, true, 'Links', 'no other page leads here');
            }
            $thin = self::THIN[$p['lang']] ?? self::THIN['en'];
            if ($p['words'] < $thin) {
                $say($path, false, 'Words', "only {$p['words']} on the whole page");
            }
            $days = isset($p['reviewed']) ? self::days($p['reviewed'], $today) : 0;
            if ($days > self::OLD_DAYS) {
                $say($path, false, 'Review', "last read through $days days ago");
            }
        }
        foreach (['title' => 'Title', 'about' => 'Description'] as $k => $name) {
            foreach ($same[$k] as $paths) {
                foreach (count($paths) > 1 ? $paths : [] as $path) {
                    $say($path, true, $name, 'the same as on ' . implode(', ', array_diff($paths, [$path])));
                }
            }
        }
        if ($values['ga4'] !== '' && $values['gtm'] !== '') {
            $say('engines', false, 'Statistics', 'both Google Analytics and the Tag Manager are set: if the Tag Manager starts Analytics as well, every visit counts twice');
        }
        usort($out, static fn(array $a, array $b): int => $b['bad'] <=> $a['bad']);
        return $out;
    }

    /** The same, read from the private folder while nothing has changed. @param array<string,mixed> $values @return list<array{at:string,bad:bool,what:string,words:string}> */
    public static function kept(Build $build, array $values, string $web, string $today, string $own): array
    {
        $key = hash('sha256', $build->id() . $today . Head::json($values));
        $file = "$own/" . self::FILE;
        $is = is_file($file) ? json_decode((string) @file_get_contents($file), true) : null;
        if (is_array($is) && ($is['key'] ?? '') === $key) {
            return $is['list'];
        }
        $list = self::look($build, $values, $web, $today);
        if (is_dir($own) && is_writable($own)) {
            $part = $file . bin2hex(random_bytes(4));
            @file_put_contents($part, Head::json(['key' => $key, 'list' => $list])) && @rename($part, $file);
        }
        return $list;
    }

    public static function days(string $since, string $today): int
    {
        return (int) round((strtotime("$today UTC") - strtotime("$since UTC")) / 86400);
    }
}
