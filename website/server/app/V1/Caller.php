<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Config, Db, Refused, Request, Text, View};

/**
 * Who asks: an app or a browser, which installation, and which customer, if somebody is signed in.
 *
 * A browser keeps its tokens in cookies that no script can read, and never sees them in an answer.
 * The Android app's native part sends them in a header; a page inside the app never sees them either.
 */
final class Caller
{
    /** What devices call themselves (website/contracts/devices.json has the same list). */
    public const KINDS = ['android-phone', 'android-tablet', 'android-tv', 'android-tv-box', 'desktop-browser', 'mobile-browser', 'tv-browser', 'other'];

    public static string $client = '';
    public static string $install = '';
    public static string $version = '';
    public static string $device = 'other';
    public static string $lang = 'en';

    /** @var array<string,mixed>|null|false false: not looked yet */
    private static array|null|false $session = false;

    public static function start(): void
    {
        $head = static fn(string $n): string => is_string($_SERVER["HTTP_$n"] ?? null) ? trim($_SERVER["HTTP_$n"]) : '';
        self::$client = in_array($head('X_CLIENT'), ['web', 'app'], true) ? $head('X_CLIENT') : '';
        $install = strtolower($head('X_INSTALL'));
        self::$install = Id::is($install) ? $install : '';
        self::$version = preg_match('/^\d{1,4}(\.\d{1,5}){1,2}$/D', $head('X_APP_VERSION')) ? $head('X_APP_VERSION') : '';
        self::$device = in_array($head('X_DEVICE'), self::KINDS, true) ? $head('X_DEVICE') : 'other';
        self::$lang = $head('X_LANG') === 'ta' ? 'ta' : 'en';
        $origin = self::origin();
        // The app's own part is no browser page: whoever sends an Origin cannot be it.
        if (self::$client === 'app' && $origin !== null) {
            throw new Refused(403, 'other_site');
        }
        if ($origin !== null && !Request::sameOrigin() && self::listed($origin)) {
            header("Access-Control-Allow-Origin: $origin");
            header('Access-Control-Allow-Credentials: true');
            header('Access-Control-Expose-Headers: Retry-After');
        }
    }

    private static function origin(): ?string
    {
        $o = $_SERVER['HTTP_ORIGIN'] ?? null;
        return is_string($o) ? $o : null;
    }

    /** Other addresses of our own that may use this one, such as the games' own. */
    public static function listed(string $origin): bool
    {
        return in_array($origin, (array) Config::get('accounts.origins', []), true);
    }

    public static function preflight(): void
    {
        $origin = self::origin();
        if ($origin === null || !(self::listed($origin) || Request::sameOrigin())) {
            throw new Refused(403, 'other_site');
        }
        header('Access-Control-Allow-Methods: GET, POST, PATCH, DELETE');
        header('Access-Control-Allow-Headers: Content-Type, X-Client, X-Install, X-App-Version, X-Device, X-Lang, X-HTTP-Method-Override');
        header('Access-Control-Max-Age: 600');
    }

    /** A page of a stranger must not change anything with the visitor's cookies. */
    private static function ours(): void
    {
        $origin = self::origin();
        $fine = $origin === null ? Request::sameOrigin() : (Request::sameOrigin() || self::listed($origin));
        // No page can send this header to another site unless that site allows it.
        if (!$fine || self::$client === '') {
            throw new Refused(403, 'other_site');
        }
    }

    /** What was sent, after the check where it came from. Every change goes through here. @return array<string,mixed> */
    public static function body(int $most = 8000): array
    {
        self::ours();
        if (Router::$method === 'DELETE' && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) === 0) {
            return [];
        }
        return Request::json($most, false);
    }

    public static function needInstall(): string
    {
        return self::$install !== '' ? self::$install : throw new Refused(400, 'install_missing');
    }

    /** The installation's number is kept as a one-way code only. */
    public static function installHash(): string
    {
        return Config::sign('install', self::needInstall());
    }

    /**
     * The session of whoever asks, with the customer: id, customer_id, device_id, access_version, status ...
     * @return array<string,mixed>|null
     */
    public static function session(): ?array
    {
        if (self::$session === false) {
            self::$session = Sessions::of(self::access());
        }
        return self::$session;
    }

    private static function access(): string
    {
        $auth = (string) ($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
        if (self::$client === 'app') {
            return preg_match('/^Bearer ([A-Za-z0-9_-]{43})$/D', $auth, $m) ? $m[1] : '';
        }
        return Cookies::access();
    }

    /** Somebody is signed in on this device, though the short token may be over. */
    public static function hasTokens(): bool
    {
        return self::access() !== '' || (self::$client !== 'app' && Cookies::refresh() !== '');
    }

    /** @return array<string,mixed> the customer's row */
    public static function customer(): array
    {
        $s = self::session() ?? throw new Refused(401, 'sign_in');
        if ($s['status'] !== 'active') {
            throw new Refused(403, 'suspended');
        }
        return Db::row('SELECT * FROM customers WHERE id = ?', [$s['customer_id']]) ?? throw new Refused(401, 'sign_in');
    }

    public static function forget(): void
    {
        self::$session = null;
    }

    /** What the caller says about its device. @param array<string,mixed> $in @return array<string,string> */
    public static function deviceOf(array $in): array
    {
        $d = is_array($in['device'] ?? null) ? $in['device'] : [];
        $name = mb_substr(Text::line($d['name'] ?? ''), 0, 60);
        $kind = self::$device;
        // A browser need not say what it is, and cannot when it comes back from Google.
        $agent = (string) ($_SERVER['HTTP_USER_AGENT'] ?? '');
        if (self::$client !== 'app' && $agent !== '') {
            $name = $name !== '' ? $name : View::device($agent);
            $kind = $kind !== 'other' ? $kind : match (true) {
                (bool) preg_match('/SMART-?TV|Tizen.*TV|Web0S|GoogleTV|Android TV|BRAVIA|HbbTV|\bAFT[A-Z]/i', $agent) => 'tv-browser',
                (bool) preg_match('/Mobi|Android|iPhone|iPad/', $agent) => 'mobile-browser',
                str_starts_with($agent, 'Mozilla/') => 'desktop-browser',
                default => 'other',
            };
        }
        return ['name' => $name, 'kind' => $kind, 'os' => mb_substr(Text::line($d['os'] ?? ''), 0, 40), 'app_version' => self::$version];
    }
}
