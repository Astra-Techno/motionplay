<?php
declare(strict_types=1);

namespace Site\Seo;

/**
 * What the owner has set for search, as one value: once as a draft, once as published, and once for each version in
 * the history. Only what differs from the website's own words is in it.
 */
final class Values
{
    public const CODES = ['google' => 'Google Search Console', 'bing' => 'Bing Webmaster Tools', 'ga4' => 'Google Analytics', 'gtm' => 'Google Tag Manager'];
    public const FIELDS = ['title' => 'title', 'about' => 'description', 'image' => 'picture for link cards'];
    public const LANGS = ['en' => 'English', 'ta' => 'Tamil'];

    /** @return array<string,mixed> */
    public static function none(): array
    {
        return ['pages' => [], 'redirects' => [], 'google' => '', 'bing' => '', 'ga4' => '', 'gtm' => '', 'training' => '', 'indexNow' => false, 'key' => ''];
    }

    /** Kept values in the right form, whatever an older program wrote. @return array<string,mixed> */
    public static function read(mixed $kept): array
    {
        $kept = is_array($kept) ? $kept : [];
        $out = self::none();
        foreach ($out as $k => $v) {
            if (isset($kept[$k]) && gettype($kept[$k]) === gettype($v)) {
                $out[$k] = $kept[$k];
            }
        }
        $pages = [];
        foreach ($out['pages'] as $path => $p) {
            $p = is_array($p) ? array_filter(array_intersect_key($p, self::FIELDS), static fn($v) => is_string($v) && $v !== '') + (empty($p['hidden']) ? [] : ['hidden' => true]) : [];
            if ($p !== []) {
                $pages[(string) $path] = $p;
            }
        }
        ksort($pages);
        $out['pages'] = $pages;
        $out['redirects'] = array_values(array_filter($out['redirects'], static fn($r) => is_array($r) && isset($r['from'], $r['to'], $r['kind'])));
        return $out;
    }

    /**
     * What is different, in sentences for the page before publishing and for the history.
     * @param array<string,mixed> $old @param array<string,mixed> $new @return list<string>
     */
    public static function changes(array $old, array $new, ?Build $build = null): array
    {
        $out = [];
        foreach (array_unique([...array_keys($old['pages']), ...array_keys($new['pages'])]) as $path) {
            [$a, $b] = [$old['pages'][$path] ?? [], $new['pages'][$path] ?? []];
            $name = self::name((string) $path, $build);
            foreach (self::FIELDS as $k => $words) {
                [$was, $is] = [$a[$k] ?? '', $b[$k] ?? ''];
                if ($was !== $is) {
                    $shown = $k === 'image' ? 'another one' : "\"$is\"";
                    $out[] = "$name: $words " . ($is === '' ? 'as the website has it' : "now $shown");
                }
            }
            if (!empty($a['hidden']) !== !empty($b['hidden'])) {
                $out[] = "$name: " . (empty($b['hidden']) ? 'may be found again' : 'may not be found any more');
            }
        }
        $line = static fn(array $r): string => "{$r['from']} to {$r['to']} ({$r['kind']})";
        [$a, $b] = [array_map($line, $old['redirects']), array_map($line, $new['redirects'])];
        foreach (array_diff($b, $a) as $l) {
            $out[] = "Redirect added: $l";
        }
        foreach (array_diff($a, $b) as $l) {
            $out[] = "Redirect taken away: $l";
        }
        foreach (self::CODES as $k => $words) {
            if ($old[$k] !== $new[$k]) {
                $out[] = "$words: " . ($new[$k] === '' ? 'taken away' : $new[$k]);
            }
        }
        if ($old['training'] !== $new['training']) {
            $out[] = 'Robots that train AI models: ' . match ($new['training']) {
                'allow' => 'may read the website', 'block' => 'are asked to stay away', default => 'as the website has it'
            };
        }
        if ($old['indexNow'] !== $new['indexNow']) {
            $out[] = 'Telling search engines about changed pages (IndexNow): ' . ($new['indexNow'] ? 'on' : 'off');
        }
        return $out;
    }

    private static function name(string $path, ?Build $build): string
    {
        $p = $build?->page($path);
        return $p === null ? $path : Build::name($build->page($p['group']) ?? $p) . ', ' . (self::LANGS[$p['lang']] ?? $p['lang']);
    }
}
