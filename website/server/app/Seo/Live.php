<?php
declare(strict_types=1);

namespace Site\Seo;

/**
 * What is published, as one small file in the private folder: for the redirects, the key of IndexNow and the
 * page in the browser. Nobody who visits the website waits for the database because of it. Written by Publisher only.
 */
final class Live
{
    public const FILE = 'live.json';
    /** @var array<string,array<string,mixed>> */
    private static array $read = [];

    /** The folder of this part: beside config.php, outside the public one. */
    public static function folder(): string
    {
        return dirname(getenv('SITE_CONFIG') ?: \Site\ROOT . '/config.php') . '/seo';
    }

    /** @return array<string,mixed> */
    public static function in(string $folder): array
    {
        if (!isset(self::$read[$folder])) {
            $file = "$folder/" . self::FILE;
            $is = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;
            self::$read[$folder] = is_array($is) ? $is : [];
        }
        return self::$read[$folder];
    }

    /** @return array<string,mixed> */
    public static function now(): array
    {
        return self::in(self::folder());
    }

    public static function forget(): void
    {
        self::$read = [];
    }

    /**
     * The part of GET /api/settings: what differs from the built pages, for the way from one page to the next.
     * @return array<string,array<string,mixed>>
     */
    public static function pages(): array
    {
        return (array) (self::now()['pages'] ?? []);
    }

    /** @param array<string,mixed> $values @return array<string,mixed> what the file says */
    public static function from(array $values, Build $build): array
    {
        $pages = [];
        foreach ($values['pages'] as $path => $set) {
            if (($build->page((string) $path)['open'] ?? false) !== true) {
                continue;
            }
            // A picture is kept by its name; its address belongs to this build.
            $image = isset($set['image']) ? $build->picture($set['image']) : null;
            $set = array_diff_key($set, ['image' => 1]) + ($image === null ? [] : ['image' => $image]);
            if ($set !== []) {
                $pages[$path] = $set;
            }
        }
        $moved = [];
        foreach ($values['redirects'] as $r) {
            $moved[$r['from']] = [$r['to'], $r['kind']];
        }
        return ['moved' => $moved, 'key' => $values['indexNow'] ? $values['key'] : '', 'pages' => $pages];
    }
}
