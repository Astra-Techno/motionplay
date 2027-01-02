<?php
declare(strict_types=1);

namespace Site\Seo;

/**
 * Tells Bing, Yandex, Seznam, Naver and the other search engines of indexnow.org which pages changed. Google does not
 * take part. Nothing goes out by itself: only when somebody presses the button, and at most once an hour.
 */
final class IndexNow
{
    public const ADDRESS = 'https://api.indexnow.org/indexnow';
    public const WAIT = 3600;
    private const MOST = 10000;

    /** What a search engine sees of each page: another mark, something to tell. @param array<string,mixed> $values published @return array<string,string> */
    public static function marks(Build $build, array $values): array
    {
        $out = [];
        foreach ($build->pages() as $path => $p) {
            if ($p['open']) {
                $set = $values['pages'][$path] ?? [];
                $out[$path] = substr(hash('sha256', implode("\n", [$p['text'], $set['title'] ?? $p['title'], $set['about'] ?? $p['about'], empty($set['hidden']) ? '' : 'hidden'])), 0, 12);
            }
        }
        return $out;
    }

    /**
     * The pages that changed since the last time; the first time all that may be found. A page taken out of search is told
     * as well, so that it goes soon. @param array<string,string> $last marks of the last time @param array<string,mixed> $values @return list<string>
     */
    public static function changed(Build $build, array $values, array $last): array
    {
        $out = [];
        foreach (self::marks($build, $values) as $path => $mark) {
            if (($last[$path] ?? '') !== $mark && (isset($last[$path]) || empty($values['pages'][$path]['hidden']))) {
                $out[] = $path;
            }
        }
        return $out;
    }

    /**
     * @param list<string> $paths @param callable(string,string):int $send address and JSON => status, 0: nobody answered
     * @return array{ok:bool,words:string}
     */
    public static function tell(Build $build, string $key, array $paths, callable $send): array
    {
        if (!preg_match(Lost::KEY, $key) || $paths === []) {
            throw new \LogicException('nothing to tell');
        }
        $status = $send(self::ADDRESS, Head::json([
            'host' => $build->host(), 'key' => $key, 'keyLocation' => $build->site() . "/$key.txt",
            'urlList' => array_map(static fn(string $p): string => $build->site() . $p, array_slice($paths, 0, self::MOST)),
        ]));
        $n = count($paths) === 1 ? '1 page' : count($paths) . ' pages';
        return match (true) {
            $status === 200 => ['ok' => true, 'words' => "$n told and accepted."],
            $status === 202 => ['ok' => true, 'words' => "$n told. The key is still being checked; that is usual the first time."],
            $status === 403 => ['ok' => false, 'words' => "The key was not accepted. Open {$build->site()}/$key.txt: it has to show the key. Publish once more if it does not."],
            $status === 422 => ['ok' => false, 'words' => 'The addresses do not fit the key or the website.'],
            $status === 429 => ['ok' => false, 'words' => 'That was too often for them. Try again tomorrow.'],
            $status === 0 => ['ok' => false, 'words' => 'Nobody answered. Try again later.'],
            default => ['ok' => false, 'words' => "They answered with an error ($status). Try again later."],
        };
    }

    /** The real way out. */
    public static function post(string $url, string $json): int
    {
        if (!function_exists('curl_init')) {
            throw new Fault('The PHP extension curl is missing on the hosting; switch it on under "PHP extensions".');
        }
        $c = curl_init($url);
        curl_setopt_array($c, [
            CURLOPT_POST => true, CURLOPT_POSTFIELDS => $json, CURLOPT_HTTPHEADER => ['Content-Type: application/json; charset=utf-8'],
            CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 10, CURLOPT_FOLLOWLOCATION => false, CURLOPT_USERAGENT => 'website',
            CURLOPT_PROTOCOLS => CURLPROTO_HTTPS, CURLOPT_RETURNTRANSFER => true,
        ]);
        return curl_exec($c) === false ? 0 : (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE);
    }
}
