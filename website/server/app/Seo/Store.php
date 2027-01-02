<?php
declare(strict_types=1);

namespace Site\Seo;

use Site\{Db, Settings};

/** What is set for search, in the table `settings`: a draft, what is published, and the last versions. Each is one value. */
final class Store
{
    public const DRAFT = 'search-draft';
    public const LIVE = 'search-published';
    public const PAST = 'search-history';
    /** What search engines were told the last time (IndexNow). */
    public const TOLD = 'search-told';
    public const MOST = 30;

    /** @param bool $hold inside Db::together: nobody else changes it meanwhile */
    public static function get(string $name, bool $hold = false): mixed
    {
        $v = Db::value('SELECT value FROM settings WHERE name = ?' . ($hold ? ' FOR UPDATE' : ''), [$name]);
        return $v === null ? null : json_decode((string) $v, true);
    }

    public static function put(string $name, mixed $value): void
    {
        Db::run(
            'INSERT INTO settings (name, value, updated_at) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE value = VALUES(value), updated_at = VALUES(updated_at)',
            [$name, json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR), Db::now()],
        );
    }

    /** @return array<string,mixed> */
    public static function published(bool $hold = false): array
    {
        return Values::read(self::get(self::LIVE, $hold));
    }

    /** Was anything ever published? */
    public static function began(): bool
    {
        return self::get(self::LIVE) !== null;
    }

    /** @return array<string,mixed> what is saved; without a draft what is published */
    public static function draft(?Build $build, bool $hold = false): array
    {
        $kept = self::get(self::DRAFT, $hold) ?? self::get(self::LIVE, $hold);
        return $kept === null ? self::fromBefore($build) : Values::read($kept);
    }

    /** What stood in the old tab "Search engines" of the settings, as the first draft. @return array<string,mixed> */
    private static function fromBefore(?Build $build): array
    {
        $old = Settings::get('seo');
        $out = Values::none();
        foreach ($build?->group('/') ?? [] as $lang => $path) {
            $title = (string) ($old['title'][$lang] ?? '');
            $about = (string) ($old['about'][$lang] ?? '');
            // The name of the brand stood before it.
            $brand = explode(' – ', $build->page($path)['title'])[0];
            $set = ($title === '' ? [] : ['title' => "$brand – $title"]) + ($about === '' ? [] : ['about' => $about]);
            if ($set !== []) {
                $out['pages'][$path] = $set;
            }
        }
        $out['google'] = (string) ($old['google'] ?? '');
        $out['ga4'] = (string) Settings::get('analytics.ga4');
        $out['gtm'] = (string) Settings::get('analytics.gtm');
        return $out;
    }

    /** The newest first. @return list<array{n:int,at:string,who:string,what:list<string>,values:array<string,mixed>}> */
    public static function past(bool $hold = false): array
    {
        $is = self::get(self::PAST, $hold);
        return is_array($is) ? array_values(array_filter($is, static fn($h) => is_array($h) && isset($h['n'], $h['at'], $h['values']))) : [];
    }
}
