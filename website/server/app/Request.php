<?php
declare(strict_types=1);

namespace Site;

final class Request
{
    public static function method(): string
    {
        return $_SERVER['REQUEST_METHOD'] ?? 'GET';
    }

    public static function https(): bool
    {
        $s = strtolower((string) ($_SERVER['HTTPS'] ?? ''));
        return ($s !== '' && $s !== 'off')
            || (int) ($_SERVER['SERVER_PORT'] ?? 0) === 443
            || (Config::get('address_header') && ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    }

    /** The visitor's address, as the web server saw it. */
    public static function address(): string
    {
        $header = (string) Config::get('address_header', '');
        if ($header !== '') {
            $value = (string) ($_SERVER['HTTP_' . strtoupper(strtr($header, '-', '_'))] ?? '');
            // Each proxy adds at the end; what stands in front the visitor could have written.
            $list = explode(',', $value);
            $value = trim(end($list));
            if (filter_var($value, FILTER_VALIDATE_IP)) {
                return $value;
            }
        }
        return (string) ($_SERVER['REMOTE_ADDR'] ?? '');
    }

    /** For counting: one household with IPv6 has endless addresses, but one network (/64). */
    public static function network(): string
    {
        // Some servers write 1.2.3.4 as ::ffff:1.2.3.4.
        $address = (string) preg_replace('/^::ffff:(?=\d+\.)/i', '', self::address());
        $raw = @inet_pton($address);
        return $raw !== false && strlen($raw) === 16 ? bin2hex(substr($raw, 0, 8)) : $address;
    }

    /** A page of another website must not send anything here. */
    public static function sameOrigin(): bool
    {
        $site = $_SERVER['HTTP_SEC_FETCH_SITE'] ?? '';
        if ($site !== '' && $site !== 'same-origin' && $site !== 'none') {
            return false;
        }
        $origin = $_SERVER['HTTP_ORIGIN'] ?? null;
        if ($origin === null) {
            return true;
        }
        $parts = parse_url($origin);
        $host = ($parts['host'] ?? '') . (isset($parts['port']) ? ':' . $parts['port'] : '');
        return $host !== '' && strcasecmp($host, (string) ($_SERVER['HTTP_HOST'] ?? '')) === 0;
    }

    /**
     * The JSON object that was sent.
     * @return array<string,mixed>
     */
    public static function json(int $most, bool $checkOrigin = true): array
    {
        if (!str_starts_with(strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? '')), 'application/json')) {
            throw new Refused(415, 'json_only');
        }
        if ($checkOrigin && !self::sameOrigin()) {
            throw new Refused(403, 'other_site');
        }
        $raw = (string) file_get_contents('php://input', length: $most + 1);
        if (strlen($raw) > $most) {
            throw new Refused(413, 'too_large');
        }
        $body = json_decode($raw, true, 16);
        if (!is_array($body) || ($body !== [] && array_is_list($body))) {
            throw new Refused(400, 'not_json');
        }
        return $body;
    }
}
