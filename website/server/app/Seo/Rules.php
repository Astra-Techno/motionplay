<?php
declare(strict_types=1);

namespace Site\Seo;

use Site\{Refused, Text};

/**
 * What may be set for search: one place for the forms, for publishing and for going back. Each check gives back what
 * is kept, or throws with words that stand beside the field.
 */
final class Rules
{
    /** The least, a good range, the most: in letters as a reader sees them (a Tamil letter with its sign is one). */
    public const LENGTH = ['title' => [15, 25, 60, 65], 'about' => [50, 70, 158, 165]];
    /** What a redirect may not start from: programs, the app, and addresses that have a rule of their own in .htaccess. */
    private const SHUT = ['api', 'v1', 'admin', 'account', 'app', 'en', 'games', 'ta/games', 'assets', 'tracking', 'site-private'];
    /** As in public/.htaccess: only such an address ever reaches the small program that answers redirects. */
    public const ADDRESS = '#^/(?:[a-z0-9-]+/)+$#D';
    private const MOST_REDIRECTS = 200;

    public static function length(string $text): int
    {
        return (int) preg_match_all('/\X/u', $text);
    }

    /** A title or a description. '' means: the website's own words. */
    public static function words(string $kind, mixed $raw): string
    {
        $text = Text::line($raw);
        if ($text === '') {
            return is_string($raw) && trim($raw) !== '' ? throw self::no('these letters cannot be read.') : '';
        }
        [$least, , , $most] = self::LENGTH[$kind];
        $n = self::length($text);
        return match (true) {
            (bool) preg_match('/[<>{}]|&(#?\w+);/u', $text) => throw self::no('plain words only, without <, >, { or }.'),
            (bool) preg_match('#\w://|\bwww\.|\b[a-z0-9-]+\.(com|in|org|net|io|app|co|tv|dev|info|biz)\b#iu', $text) => throw self::no('no web address here.'),
            // Signs that go over their neighbours or draw nothing at all.
            (bool) preg_match('/\p{M}{5,}/u', $text) || !preg_match('/\p{L}/u', $text) => throw self::no('these letters cannot be read.'),
            $n < $least => throw self::no("at least $least letters, this has $n."),
            $n > $most => throw self::no("at most $most letters, this has $n."),
            default => $text,
        };
    }

    /** What is allowed and still not good. */
    public static function hint(string $kind, string $text, string $lang): ?string
    {
        [, $from, $to] = self::LENGTH[$kind];
        $n = self::length($text);
        return match (true) {
            $n < $from => "Rather short ($n letters): $from to $to say more.",
            $n > $to => "Rather long ($n letters): search engines may cut it after about $to.",
            $lang === 'ta' && !preg_match('/\p{Tamil}/u', $text) => 'There is no Tamil in it.',
            default => null,
        };
    }

    /** A picture that this build has, in this language or without words. '' means: the page's own. */
    public static function image(mixed $raw, string $lang, Build $build): string
    {
        return $raw === '' || $raw === null ? '' : (is_string($raw) && isset($build->pictures($lang)[$raw]) ? $raw : throw self::no('choose a picture from the list.'));
    }

    /** A code of one of the services; '' switches it off. */
    public static function code(string $kind, mixed $raw): string
    {
        return match ($kind) {
            'google' => Ids::google($raw), 'bing' => Ids::bing($raw), 'ga4' => Ids::ga4($raw), 'gtm' => Ids::gtm($raw),
        };
    }

    /** "https://movenwow.com/old-page" or "old-page" becomes "/old-page/". */
    public static function address(mixed $raw, Build $build): string
    {
        $v = Text::line($raw);
        $v = (string) preg_replace('#^https?://(www\.)?' . preg_quote($build->host(), '#') . '(?=/|$)#i', '', $v);
        if (preg_match('#^[a-z][a-z0-9+.-]*:|^//|\\\\#i', $v)) {
            throw self::no('only addresses on this website.');
        }
        $v = '/' . trim((string) preg_replace('/[?#].*$/', '', $v), '/') . '/';
        return $v === '//' ? '/' : $v;
    }

    /**
     * One redirect, checked against the pages and all others.
     * @param array<string,mixed> $in @param list<array<string,mixed>> $others @param string $web the public folder
     * @return array{from:string,to:string,kind:int,note:string}
     */
    public static function redirect(array $in, array $others, Build $build, string $web): array
    {
        $wrong = [];
        $try = static function (string $field, callable $do) use (&$wrong): mixed {
            try {
                return $do();
            } catch (Refused $e) {
                $wrong[$field] = $e->getMessage();
                return '';
            }
        };
        $from = $try('from', static function () use ($in, $others, $build, $web): string {
            $v = self::address($in['from'] ?? '', $build);
            $first = implode('|', array_map(static fn($s) => preg_quote($s, '#'), self::SHUT));
            return match (true) {
                $v === '/' => throw self::no('which address is old?'),
                strlen($v) > 150 || !preg_match(self::ADDRESS, $v) => throw self::no('small letters, digits, - and / only.'),
                (bool) preg_match("#^/(?:$first)/#", $v) => throw self::no('this address has a fixed use on this website.'),
                $build->page($v) !== null => throw self::no('this is a page of the website. Only an address where nothing lies can lead on.'),
                file_exists($web . $v) => throw self::no('something lies at this address on the hosting.'),
                in_array($v, array_column($others, 'from'), true) => throw self::no('there is a redirect from here already.'),
                in_array($v, array_column($others, 'to'), true) => throw self::no('another redirect leads here. Let that one go straight to the new page.'),
                default => $v,
            };
        });
        $to = $try('to', static function () use ($in, $others, $from, $build): string {
            $v = self::address($in['to'] ?? '', $build);
            return match (true) {
                Text::line($in['to'] ?? '') === '' => throw self::no('where does it lead?'),
                $v === $from => throw self::no('it would lead to itself.'),
                in_array($v, array_column($others, 'from'), true) => throw self::no('there is a redirect from that address. Choose the page where that one ends.'),
                $build->page($v) === null => throw self::no('no page of this website has this address.'),
                default => $v,
            };
        });
        $kind = $try('kind', static fn(): int => in_array((string) (is_scalar($in['kind'] ?? null) ? $in['kind'] : ''), ['301', '302'], true) ? (int) $in['kind'] : throw self::no('choose one of the two.'));
        $note = Text::line($in['note'] ?? '');
        if (mb_strlen($note) > 120) {
            $wrong['note'] = 'at most 120 letters.';
        }
        if (count($others) >= self::MOST_REDIRECTS) {
            $wrong['from'] = 'at most ' . self::MOST_REDIRECTS . ' redirects. Take away old ones first.';
        }
        if ($wrong !== []) {
            throw new Refused(422, 'The redirect was not added.', $wrong);
        }
        return ['from' => $from, 'to' => $to, 'kind' => $kind, 'note' => $note];
    }

    /**
     * Titles and descriptions that stand twice in one language, or hide the front page.
     * @param array<string,mixed> $set for this page: title, about, hidden @param array<string,mixed> $values all that is set
     * @return array<string,string> field => what is wrong
     */
    public static function page(string $path, array $set, array $values, Build $build): array
    {
        $out = [];
        $p = $build->page($path) ?? throw new Refused(404, 'There is no such page.');
        foreach (['title', 'about'] as $k) {
            if (($set[$k] ?? '') === '') {
                continue;
            }
            foreach ($build->pages() as $other => $o) {
                if ($other !== $path && $o['lang'] === $p['lang'] && mb_strtolower($values['pages'][$other][$k] ?? $o[$k]) === mb_strtolower($set[$k])) {
                    $out[$k] = '"' . Build::name($o) . '" has the same. Each page needs its own.';
                    break;
                }
            }
        }
        if (!empty($set['hidden']) && $p['group'] === '/') {
            $out['hidden'] = 'the front page has to be found.';
        }
        return $out;
    }

    /**
     * All values once more, before they go online. Old versions are checked as well: a page may be gone by now.
     * @param array<string,mixed> $values @return list<array{0:string,1:string}> where (an address or a tab), what is wrong
     */
    public static function all(array $values, Build $build, string $web): array
    {
        $out = [];
        $say = static function (string $where, callable $do) use (&$out): void {
            try {
                $do();
            } catch (Refused $e) {
                foreach ($e->fields ?: [$e->getMessage()] as $k => $words) {
                    $out[] = [$where, (is_string($k) ? "$k: " : '') . $words];
                }
            }
        };
        foreach ($values['pages'] as $path => $set) {
            $p = $build->page((string) $path);
            if ($p === null || !$p['open']) {
                $out[] = [(string) $path, $p === null ? 'This page is not on the website any more.' : 'This page is kept out of search by the website itself.'];
                continue;
            }
            foreach (['title' => 'title', 'about' => 'description'] as $k => $words) {
                $say((string) $path, static function () use ($k, $set, $words): void {
                    try {
                        self::words($k, $set[$k] ?? '') === ($set[$k] ?? '') || throw self::no('these letters cannot be read.');
                    } catch (Refused $e) {
                        throw self::no(ucfirst($words) . ': ' . $e->getMessage());
                    }
                });
            }
            $say((string) $path, static fn() => self::image($set['image'] ?? '', $p['lang'], $build));
            foreach (self::page((string) $path, $set, $values, $build) as $k => $words) {
                $out[] = [(string) $path, ucfirst(Values::FIELDS[$k] ?? 'search') . ': ' . $words];
            }
        }
        foreach ($values['redirects'] as $n => $r) {
            $others = $values['redirects'];
            unset($others[$n]);
            $say('redirects', static function () use ($r, $others, $build, $web): void {
                try {
                    self::redirect($r, array_values($others), $build, $web);
                } catch (Refused $e) {
                    throw self::no(Text::line($r['from']) . ': ' . implode(' ', $e->fields));
                }
            });
        }
        foreach (array_keys(Values::CODES) as $k) {
            $say('engines', static function () use ($k, $values): void {
                try {
                    self::code($k, $values[$k]);
                } catch (Refused $e) {
                    throw self::no(Values::CODES[$k] . ': ' . $e->getMessage());
                }
            });
        }
        if (!in_array($values['training'], ['', 'allow', 'block'], true) || ($values['key'] !== '' && !preg_match(Lost::KEY, $values['key'])) || ($values['indexNow'] && $values['key'] === '')) {
            $out[] = ['engines', 'Save this page once more.'];
        }
        return $out;
    }

    private static function no(string $why): Refused
    {
        return new Refused(422, $why);
    }
}
