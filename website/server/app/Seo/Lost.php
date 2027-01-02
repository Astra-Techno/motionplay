<?php
declare(strict_types=1);

namespace Site\Seo;

/**
 * An ordinary address at which nothing lies (public/lost.php, see .htaccess): it may have moved, or it is the key file
 * for IndexNow. Everything else gets the finished page "not here" with status 404. No database, no settings file.
 */
final class Lost
{
    public const KEY = '/^[0-9a-f]{32}$/D';

    /**
     * @param array<string,mixed> $live
     * @return array{status:int,to?:string,text?:string}
     */
    public static function find(string $uri, array $live): array
    {
        [$path, $query] = explode('?', $uri, 2) + [1 => ''];
        if (preg_match('#^/([0-9a-f]{32})\.txt$#D', $path, $m)) {
            $key = (string) ($live['key'] ?? '');
            return $key !== '' && hash_equals($key, $m[1]) ? ['status' => 200, 'text' => $key] : ['status' => 404];
        }
        $to = $live['moved'][rtrim($path, '/') . '/'] ?? null;
        // Only to an address on this website, whatever somebody wrote into the file.
        if (!is_array($to) || !in_array($to[1] ?? 0, [301, 302], true) || !preg_match('#^/(?:[a-z0-9-]+/)*$#D', (string) ($to[0] ?? ''))) {
            return ['status' => 404];
        }
        // What an advertisement hung on the old address comes along.
        return ['status' => $to[1], 'to' => $to[0] . ($query !== '' && preg_match('/^[\x21-\x7e]{1,1000}$/D', $query) ? "?$query" : '')];
    }
}
