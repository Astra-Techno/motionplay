<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Config, NotReady};

/** Asks another server of ours to trust, such as Google: only https, no detours, a short answer, not for long. */
final class Fetch
{
    private const MOST_BYTES = 65536;

    /**
     * @param array<string,string>|null $form sent as POST
     * @return array{status:int,cache:string,body:string} status 0: nobody answered
     */
    public static function ask(string $url, ?array $form = null): array
    {
        if (!function_exists('curl_init')) {
            throw new NotReady('the PHP extension curl is missing; signing in with Google needs it');
        }
        $body = $cache = '';
        $c = curl_init($url);
        curl_setopt_array($c, [
            CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 8, CURLOPT_FOLLOWLOCATION => false, CURLOPT_USERAGENT => 'website',
            // http only for the pretended Google of the tests.
            CURLOPT_PROTOCOLS => Config::get('allow_http') ? CURLPROTO_HTTP | CURLPROTO_HTTPS : CURLPROTO_HTTPS,
            CURLOPT_HEADERFUNCTION => static function ($c, string $line) use (&$cache): int {
                if (stripos($line, 'cache-control:') === 0) {
                    $cache = trim(substr($line, 14));
                }
                return strlen($line);
            },
            CURLOPT_WRITEFUNCTION => static function ($c, string $piece) use (&$body): int {
                $body .= $piece;
                return strlen($body) > self::MOST_BYTES ? 0 : strlen($piece);
            },
        ] + ($form === null ? [] : [CURLOPT_POST => true, CURLOPT_POSTFIELDS => http_build_query($form)]));
        $fine = curl_exec($c) === true;
        return ['status' => $fine ? (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE) : 0, 'cache' => $cache, 'body' => $fine ? $body : ''];
    }
}
