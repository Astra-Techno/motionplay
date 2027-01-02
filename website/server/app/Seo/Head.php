<?php
declare(strict_types=1);

namespace Site\Seo;

/**
 * Writes what the owner set into a finished page. Only its <head> changes, and it reads afterwards as if the website
 * had been built so (src/head.ts). Each piece has to be there exactly once: a page in an unknown form stays as it is.
 */
final class Head
{
    private const AFTER_ABOUT = '#(<meta name="twitter:description" content="[^"]*" />)#';
    /** What a page carries that may not be found. The same words as `robotsOf` in src/seo/indexing.ts. */
    private const HIDDEN = 'noindex, nofollow';

    /**
     * @param string $html the build's own page
     * @param array<string,mixed> $page what the build says about it
     * @param array<string,mixed> $set title, about, image (an address of this build), hidden
     * @param list<string> $gone languages of this page that may not be found
     * @param array<string,string> $proof name of the meta => code, for the front page
     */
    public static function write(string $html, array $page, string $site, array $set, array $gone = [], array $proof = []): string
    {
        [$head, $rest] = self::cut($html);
        $old = ['title' => self::text($head, '#<title>([^<]*)</title>#'), 'about' => self::text($head, self::meta('name', 'description'))];
        $title = $set['title'] ?? $old['title'];
        $about = $set['about'] ?? $old['about'];

        if ($title !== $old['title']) {
            $head = self::one($head, '#<title>[^<]*</title>#', '<title>' . self::safe($title) . '</title>');
            foreach ([['property', 'og:title'], ['name', 'twitter:title'], ['property', 'og:image:alt']] as [$kind, $name]) {
                $head = self::say($head, $kind, $name, $title);
            }
        }
        if ($about !== $old['about']) {
            foreach ([['name', 'description'], ['property', 'og:description'], ['name', 'twitter:description']] as [$kind, $name]) {
                $head = self::say($head, $kind, $name, $about);
            }
        }
        $image = null;
        if (isset($set['image'])) {
            $image = ['old' => self::text($head, self::meta('property', 'og:image')), 'new' => $site . $set['image']];
            $head = self::say($head, 'property', 'og:image', $image['new']);
            $head = self::say($head, 'name', 'twitter:image', $image['new']);
        }
        if (!empty($set['hidden'])) {
            $head = self::say($head, 'name', 'robots', self::HIDDEN);
            $head = self::one($head, '#\n[ \t]*<link rel="canonical" [^>]*/>#', '');
            $head = (string) preg_replace('#\n[ \t]*(<link rel="alternate" hreflang="[^>]*/>|<meta (property="og:(url|image(:\w+)?)"|name="twitter:image") [^>]*/>|<script type="application/ld\+json">.*?</script>)#s', '', $head);
        } else {
            foreach ($gone as $lang) {
                $head = self::one($head, '#\n[ \t]*<link rel="alternate" hreflang="' . preg_quote($lang, '#') . '" [^>]*/>#', '');
            }
            if (in_array('en', $gone, true)) {
                $head = self::one($head, '#\n[ \t]*<link rel="alternate" hreflang="x-default" [^>]*/>#', '');
            }
            if ($title !== $old['title'] || $about !== $old['about'] || $image !== null) {
                $head = self::one($head, '#(?<=<script type="application/ld\+json">).*?(?=</script>)#s', static fn(array $m): string => self::data($m[0], $site . self::path($page), $old, ['title' => $title, 'about' => $about], $image));
            }
        }
        foreach (array_reverse($proof) as $name => $code) {
            $head = (string) preg_replace('#\n[ \t]*' . trim(self::meta('name', $name), '#') . '#', '', $head);
            $head = self::one($head, self::AFTER_ABOUT, static fn(array $m): string => "{$m[1]}\n    <meta name=\"" . self::safe($name) . '" content="' . self::safe($code) . '" />');
        }
        return $head . $rest;
    }

    /**
     * Reads a page again, before and after it is written: still whole, with one title and one address of its own.
     * @param array<string,mixed> $page @param array<string,mixed> $set
     */
    public static function check(string $html, string $original, array $page, string $site, array $set): void
    {
        [$head, $rest] = self::cut($html);
        $title = self::text($head, '#<title>([^<]*)</title>#');
        $own = $site . self::path($page);
        $canonical = preg_match_all('#<link rel="canonical" href="([^"]*)" />#', $head, $m);
        $closed = !empty($set['hidden']);
        $right = match (true) {
            $rest !== self::cut($original)[1] => 'its content changed',
            !str_ends_with(rtrim($html), '</html>') => 'its end is missing',
            $title !== ($set['title'] ?? self::text(self::cut($original)[0], '#<title>([^<]*)</title>#')) => 'another title',
            $canonical !== ($closed ? 0 : 1) || (!$closed && $m[1][0] !== $own) => 'its own address',
            str_contains(self::text($head, self::meta('name', 'robots')), 'noindex') !== $closed => 'what it says to robots',
            default => null,
        };
        if ($right !== null) {
            throw new Fault("The page {$page['file']} would not be right afterwards ($right).");
        }
    }

    /** @return array{0:string,1:string} up to </head>, and the rest */
    private static function cut(string $html): array
    {
        $at = strpos($html, '</head>');
        return $at === false || substr_count($html, '</head>') !== 1 ? throw new Fault('A page of the website has no head.') : [substr($html, 0, $at), substr($html, $at)];
    }

    /** @param array<string,mixed> $page */
    private static function path(array $page): string
    {
        return '/' . substr($page['file'], 0, -strlen('index.html'));
    }

    private static function meta(string $kind, string $name): string
    {
        return "#<meta $kind=\"" . preg_quote($name, '#') . '" content="([^"]*)" />#';
    }

    private static function text(string $head, string $form): string
    {
        return preg_match_all($form, $head, $m) === 1
            ? strtr($m[1][0], ['&amp;' => '&', '&quot;' => '"', '&lt;' => '<'])
            : throw new Fault('A page of the website has a form that the dashboard does not know.');
    }

    private static function say(string $head, string $kind, string $name, string $text): string
    {
        return self::one($head, self::meta($kind, $name), "<meta $kind=\"$name\" content=\"" . self::safe($text) . '" />');
    }

    private static function one(string $head, string $form, string|callable $to): string
    {
        $out = preg_replace_callback($form, is_string($to) ? static fn(): string => $to : $to, $head, -1, $n);
        return is_string($out) && $n === 1 ? $out : throw new Fault('A page of the website has a form that the dashboard does not know.');
    }

    /** As `safe` in src/head.ts. */
    private static function safe(string $s): string
    {
        return strtr($s, ['&' => '&amp;', '"' => '&quot;', '<' => '&lt;']);
    }

    /**
     * The same words in the structured data: the name and description of the page, and its description wherever that
     * stands again (the game, the app, the article, its film).
     * @param array<string,string> $old @param array<string,string> $new @param array{old:string,new:string}|null $image
     */
    private static function data(string $json, string $url, array $old, array $new, ?array $image): string
    {
        try {
            $all = json_decode($json, false, 64, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new Fault('The structured data of a page cannot be read.');
        }
        $walk = static function (mixed $n) use (&$walk, $url, $old, $new, $image): void {
            if ($n instanceof \stdClass) {
                if (($n->description ?? null) === $old['about']) {
                    $n->description = $new['about'];
                }
                if (($n->{'@id'} ?? null) === "$url#page" && isset($n->name)) {
                    $n->name = $new['title'];
                    if ($image !== null && ($n->primaryImageOfPage->url ?? null) === $image['old']) {
                        $n->primaryImageOfPage->url = $image['new'];
                    }
                }
                if ($image !== null && ($n->{'@id'} ?? null) === "$url#article" && ($n->image ?? null) === $image['old']) {
                    $n->image = $image['new'];
                }
            }
            if ($n instanceof \stdClass || is_array($n)) {
                foreach ((array) $n as $one) {
                    $walk($one);
                }
            }
        };
        $walk($all);
        return self::json($all);
    }

    /** Written as the build does. `<` in this form can never end the block. */
    public static function json(mixed $all): string
    {
        return str_replace('<', '\u003c', (string) json_encode($all, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_LINE_TERMINATORS | JSON_THROW_ON_ERROR));
    }
}
