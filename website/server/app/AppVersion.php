<?php
declare(strict_types=1);

namespace Site;

/**
 * Which build of the Android app the download button gives. Each build of the app puts a small text
 * file beside it (scripts/update-file.sh); browsers may not read it there, so the server does, at
 * most once in ten minutes. What cannot be read for an hour is not said any more: better no number
 * than a wrong one.
 */
final class AppVersion
{
    private const FRESH = 600;
    private const STILL_TRUE = 3600;
    /** After a try that failed, so that visitors do not all wait for it. */
    private const AGAIN = 60;
    private const MOST_BYTES = 4096;

    /**
     * `build`: when it was made, in seconds. `version`: 1.0, 1.1 and so on; null for a build from before
     * there were numbers.
     *
     * @return array{build:?int,size:?int,version:?string}
     */
    public static function now(): array
    {
        $kept = (array) Settings::get('appVersion');
        $age = time() - (int) ($kept['read'] ?? 0);
        if ($age >= self::FRESH && time() - (int) ($kept['tried'] ?? 0) >= self::AGAIN) {
            $kept['tried'] = time();
            Settings::save('appVersion', $kept);
            $new = self::parse(self::read());
            if ($new !== null) {
                $kept = $new + ['read' => time(), 'tried' => time()];
                Settings::save('appVersion', $kept);
                $age = 0;
            }
        }
        return $age < self::STILL_TRUE && isset($kept['build'], $kept['size'])
            ? ['build' => (int) $kept['build'], 'size' => (int) $kept['size'], 'version' => $kept['version'] ?? null]
            : ['build' => null, 'size' => null, 'version' => null];
    }

    /** Lines of name=value, as the app itself reads them. @return array{build:int,size:int,version:?string}|null */
    public static function parse(string $text): ?array
    {
        $is = [];
        foreach (['build' => '\d{10}', 'size' => '\d{5,9}', 'sha256' => '[0-9a-f]{64}'] as $name => $form) {
            if (!preg_match("/^$name=($form)\\s*\$/m", $text, $m)) {
                return null;
            }
            $is[$name] = $m[1];
        }
        // Made in the future, or before there was an app: not ours.
        if ((int) $is['build'] > time() + 86400 || (int) $is['build'] < 1_700_000_000) {
            return null;
        }
        $version = preg_match('/^version=(\d{1,3}\.\d{1,5})\s*$/m', $text, $m) ? $m[1] : null;
        return ['build' => (int) $is['build'], 'size' => (int) $is['size'], 'version' => $version];
    }

    private static function read(): string
    {
        // Another address only for the tests; config.php is the owner's own.
        $url = (string) Config::get('app_about', Contract::app('about'));
        $test = $url !== Contract::app('about');
        $text = '';
        if (function_exists('curl_init')) {
            $c = curl_init($url);
            curl_setopt_array($c, [
                CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 4, CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_TIMEOUT => 6,
                CURLOPT_PROTOCOLS => $test ? CURLPROTO_HTTP : CURLPROTO_HTTPS, CURLOPT_REDIR_PROTOCOLS => CURLPROTO_HTTPS,
                CURLOPT_USERAGENT => 'website', CURLOPT_FAILONERROR => true,
                CURLOPT_WRITEFUNCTION => static function ($c, string $piece) use (&$text): int {
                    $text .= $piece;
                    return strlen($text) > self::MOST_BYTES ? 0 : strlen($piece);
                },
            ]);
            return curl_exec($c) === true ? $text : '';
        }
        $how = stream_context_create(['http' => ['timeout' => 6, 'max_redirects' => 4, 'user_agent' => 'website']]);
        return (string) @file_get_contents($url, false, $how, 0, self::MOST_BYTES);
    }
}
