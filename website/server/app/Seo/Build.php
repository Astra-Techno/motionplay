<?php
declare(strict_types=1);

namespace Site\Seo;

use Site\{Config, NotReady};

use const Site\ROOT;

/** What the finished website says about itself: every page with its words, written by the build (tools/seo/pages.mjs). */
final class Build
{
    public const FILE = 'seo-pages.json';
    private static ?self $own = null;

    /** @param array<string,mixed> $is */
    public function __construct(public readonly array $is)
    {
        foreach (['build', 'site', 'files', 'robots', 'pictures', 'pages'] as $k) {
            isset($is[$k]) || throw new NotReady(self::FILE . " has no \"$k\"");
        }
    }

    /** The one of this website, or null when it was uploaded without one. */
    public static function load(): ?self
    {
        if (self::$own === null) {
            // In the private folder on the hosting, in the repository beside `server`. The first is only for the tests.
            foreach ([(string) Config::get('website.pages', ''), ROOT . '/contracts/' . self::FILE, ROOT . '/../dist/' . self::FILE] as $file) {
                if ($file !== '' && is_file($file)) {
                    self::$own = self::read($file);
                    break;
                }
            }
        }
        return self::$own;
    }

    public static function read(string $file): self
    {
        $is = json_decode((string) file_get_contents($file), true);
        return new self(is_array($is) ? $is : throw new NotReady(self::FILE . ' cannot be read'));
    }

    public function id(): string
    {
        return $this->is['build'];
    }

    /** The website's address without a slash at the end. */
    public function site(): string
    {
        return $this->is['site'];
    }

    public function host(): string
    {
        return (string) parse_url($this->is['site'], PHP_URL_HOST);
    }

    /** @return array<string,array<string,mixed>> address => page */
    public function pages(): array
    {
        return $this->is['pages'];
    }

    /** @return array<string,mixed>|null */
    public function page(string $path): ?array
    {
        return $this->is['pages'][$path] ?? null;
    }

    /** The same page in every language. @return array<string,string> language => address */
    public function group(string $group): array
    {
        $out = [];
        foreach ($this->groups()[$group] ?? [] as $path) {
            $out[$this->is['pages'][$path]['lang']] = $path;
        }
        return $out;
    }

    /** @var array<string,list<string>>|null */
    private ?array $groups = null;

    /** @return array<string,list<string>> English address => the page in every language */
    public function groups(): array
    {
        if ($this->groups === null) {
            $this->groups = [];
            foreach ($this->is['pages'] as $path => $p) {
                $this->groups[$p['group']][] = $path;
            }
        }
        return $this->groups;
    }

    /** What the team calls a page. @param array<string,mixed> $p */
    public static function name(array $p): string
    {
        return $p['group'] === '/' ? 'Front page' : ($p['name'] !== '' ? $p['name'] : ($p['h1'][0] ?? $p['group']));
    }

    /** The address of a picture for link cards by its name, or null when this build has none of that name. */
    public function picture(string $name): ?string
    {
        return $this->is['pictures'][$name] ?? null;
    }

    /** Those that fit a page in this language: with its words on them, or without any. @return array<string,string> name => words */
    public function pictures(string $lang): array
    {
        $out = [];
        foreach (array_keys($this->is['pictures']) as $name) {
            if (!preg_match('#^share/(.+)-([a-z]{2})$#', $name, $m)) {
                $out[$name] = 'Without words: ' . ($name === 'share' ? 'general' : self::words(substr($name, 6)));
            } elseif ($m[2] === $lang) {
                $at = '/' . ($m[1] === 'home' ? '' : str_replace('--', '/', $m[1]) . '/');
                $p = $this->is['pages'][$at] ?? null;
                $out[$name] = $p === null ? self::words($m[1]) : self::name($p);
            }
        }
        asort($out, SORT_NATURAL | SORT_FLAG_CASE);
        return $out;
    }

    private static function words(string $name): string
    {
        return ucfirst(strtr($name, ['--' => ', ', '-' => ' ']));
    }

    /** @return array<string,string> file => mark of the build's own version */
    public function files(): array
    {
        return array_column($this->is['pages'], 'mark', 'file') + $this->is['files'];
    }
}
