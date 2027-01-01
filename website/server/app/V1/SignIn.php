<?php
declare(strict_types=1);

namespace Site\V1;

use PDOException;
use Site\{Config, Db, Limit, Log, Refused, Request, Text};

use const Site\{HOUR};

/** Signing in with a code by e-mail or with Google, staying signed in, and signing out. */
final class SignIn
{
    /** Seconds for a visit to Google, and for proving an address afterwards. */
    private const GOOGLE = 600;
    private const LINK = 1200;

    /** @return list<array{0:string,1:string,2:callable}> */
    public static function routes(): array
    {
        return [
            ['POST', 'auth/email/request', self::ask(...)],
            ['POST', 'auth/email/verify', self::verify(...)],
            ['POST', 'auth/google/start', self::googleStart(...)],
            ['POST', 'auth/google', self::google(...)],
            ['GET', 'auth/google/web', self::googleDoor(...)],
            ['GET', 'auth/google/callback', self::googleBack(...)],
            ['POST', 'auth/refresh', self::refresh(...)],
            ['POST', 'auth/logout', self::out(...)],
            ['POST', 'auth/logout-all', self::outAll(...)],
        ];
    }

    /** Which ways are set up on this hosting, for GET /config. @return array{email:bool,googleWeb:bool,googleApp:bool} */
    public static function ways(): array
    {
        return ['email' => Config::get('mail.how', 'off') !== 'off', 'googleWeb' => Google::onWeb(), 'googleApp' => Google::inApp()];
    }

    private static function notNow(): void
    {
        if (Customers::setting('maintenance_mode', false)) {
            throw new Refused(503, 'maintenance');
        }
    }

    // By e-mail.

    /** @return array<string,mixed> */
    private static function ask(): array
    {
        $in = Caller::body();
        $email = Customers::address($in['email'] ?? null)
            ?? throw new Refused(422, 'invalid', ['email' => ($in['email'] ?? '') === '' ? 'required' : 'invalid']);
        self::notNow();
        $details = [];
        if (($in['link'] ?? null) !== null) {
            $details['link'] = self::linkOf($in['link'], $email) ?? throw new Refused(422, 'invalid', ['link' => 'invalid']);
        }
        return Codes::send('email_code', $email, ($in['lang'] ?? Caller::$lang) === 'ta' ? 'ta' : 'en', $details);
    }

    /** @return array<string,mixed> */
    private static function verify(): array
    {
        $in = Caller::body();
        $row = Codes::check('email_code', $in['challenge'] ?? null, $in['code'] ?? null);
        [$customer, $isNew] = Customers::enter(
            ['provider' => 'email', 'subject' => $row['email_key'], 'email' => $row['email']],
            Caller::$lang,
            Customers::campaign($in['campaign'] ?? ''),
        );
        if (isset($row['details']['link'])) {
            self::attach($customer, $isNew, $row['details']['link'], $row['install_hash']);
        }
        return self::open($customer, $isNew, $row['install_hash'], Caller::deviceOf($in));
    }

    // With Google, in the app.

    /** A number that Google writes into its token, so that a token from elsewhere or from before is worth nothing. @return array<string,mixed> */
    private static function googleStart(): array
    {
        Caller::body();
        if (!Google::inApp()) {
            throw new Refused(503, 'google_off');
        }
        self::notNow();
        Limit::hit('google-start', Config::sign('network', Request::network()), 300, HOUR);
        [$id, $secret] = [Id::make(), Text::token(24)];
        self::begin('google_app', $id, Config::sign('google', "$id.$secret"), Caller::installHash(), self::GOOGLE);
        return ['nonce' => "$id.$secret", 'expiresIn' => self::GOOGLE];
    }

    /** @return array<string,mixed> */
    private static function google(): array
    {
        $in = Caller::body();
        $install = Caller::installHash();
        if (!is_string($in['idToken'] ?? null) || $in['idToken'] === '') {
            throw new Refused(422, 'invalid', ['idToken' => 'required']);
        }
        if (!Google::inApp()) {
            throw new Refused(503, 'google_off');
        }
        Limit::hit('google', Config::sign('network', Request::network()), 300, HOUR);
        $claims = Google::fromApp($in['idToken']);
        $nonce = is_string($claims['nonce'] ?? null) ? $claims['nonce'] : '';
        if (self::finish('google_app', explode('.', $nonce)[0], Config::sign('google', $nonce), $install) === null) {
            throw new Refused(401, 'google_refused');
        }
        [$customer, $isNew] = self::believe($claims, $install, Customers::campaign($in['campaign'] ?? ''));
        return self::open($customer, $isNew, $install, Caller::deviceOf($in));
    }

    // With Google, in a browser.

    /** @return array<string,mixed> */
    private static function googleDoor(): array
    {
        $back = self::ownAddress($_GET['return'] ?? null) ?? throw new Refused(422, 'invalid', ['return' => 'invalid']);
        $install = strtolower(is_string($_GET['install'] ?? null) ? $_GET['install'] : '');
        if (!Id::is($install)) {
            throw new Refused(400, 'install_missing');
        }
        if (!Google::onWeb() || Customers::setting('maintenance_mode', false)) {
            return self::go($back, 'refused');
        }
        Limit::hit('google-start', Config::sign('network', Request::network()), 300, HOUR);
        $lang = ($_GET['lang'] ?? '') === 'ta' ? 'ta' : 'en';
        // The browser keeps a random text; nonce and verifier are made from it, so that the database
        // alone is no use to anybody, and another browser cannot finish this visit.
        [$id, $own] = [Id::make(), Text::token()];
        $callback = self::callback();
        self::begin('google_web', $id, Config::sign('google', "$id.$own"), Config::sign('install', $install), self::GOOGLE, [
            'return' => $back, 'lang' => $lang, 'campaign' => Customers::campaign($_GET['campaign'] ?? ''), 'callback' => $callback,
        ]);
        Cookies::visit($own, self::GOOGLE);
        [$nonce, $verifier] = self::secrets($id, $own);
        header('Location: ' . Google::door($id, $nonce, $verifier, $callback, $lang));
        Router::$status = 303;
        return [];
    }

    /** @return array<string,mixed> */
    private static function googleBack(): array
    {
        $q = static fn(string $k): string => is_string($_GET[$k] ?? null) ? $_GET[$k] : '';
        $id = $q('state');
        $own = Cookies::visited();
        Cookies::visit('', 0);
        $row = $own === '' ? null : self::finish('google_web', $id, Config::sign('google', "$id.$own"), null);
        if ($row === null) {
            return self::go('/', 'refused');
        }
        $is = $row['details'];
        if ($q('error') !== '' || $q('code') === '') {
            return self::go($is['return'], $q('error') === 'access_denied' ? 'cancelled' : 'refused');
        }
        Caller::$lang = $is['lang'];
        try {
            [$nonce, $verifier] = self::secrets($id, $own);
            $claims = Google::fromWeb($q('code'), $nonce, $verifier, $is['callback']);
            [$customer, $isNew] = self::believe($claims, $row['install_hash'], $is['campaign']);
            self::open($customer, $isNew, $row['install_hash'], Caller::deviceOf([]));
            return self::go($is['return'], 'ok');
        } catch (Problem $e) {
            return $e->getMessage() === 'prove_email' ? self::go($is['return'], 'prove_email', $e->more) : self::go($is['return'], 'refused');
        } catch (Refused $e) {
            return self::go($is['return'], ['suspended' => 'suspended', 'registration_closed' => 'closed'][$e->getMessage()] ?? 'refused');
        } catch (\Throwable $e) {
            // Somebody in a browser wants to be back on the page, not in front of an error in JSON.
            Log::error($e);
            return self::go($is['return'], 'refused');
        }
    }

    /** @return array{0:string,1:string} nonce and PKCE verifier */
    private static function secrets(string $id, string $own): array
    {
        return [Config::sign('google-nonce', "$id.$own"), Config::sign('google-verifier', "$id.$own")];
    }

    /** What happened stands behind the #, which no server and no log gets to see. @param array<string,string> $more @return array<string,mixed> */
    private static function go(string $back, string $what, array $more = []): array
    {
        header("Location: $back#" . http_build_query(['signin' => $what] + $more));
        Router::$status = 303;
        return [];
    }

    /** A path of this site, or a full address on one of our own; anything else could lead people to a stranger's page. */
    private static function ownAddress(mixed $v): ?string
    {
        $v = is_string($v) ? explode('#', $v, 2)[0] : '';
        if ($v === '' || strlen($v) > 300 || preg_match('/[^\x21-\x7e]|[\\\\"<>]/', $v)) {
            return null;
        }
        if ($v[0] === '/') {
            return str_starts_with($v, '//') ? null : $v;
        }
        foreach ([self::origin(), ...(array) Config::get('accounts.origins', [])] as $own) {
            if ($v === $own || str_starts_with($v, "$own/")) {
                return $v;
            }
        }
        return null;
    }

    private static function origin(): string
    {
        $host = (string) ($_SERVER['HTTP_HOST'] ?? '');
        if (!preg_match('/^[a-z0-9.-]{1,200}(:\d{1,5})?$/iD', $host)) {
            throw new Refused(400, 'invalid');
        }
        return (Request::https() || !Config::get('allow_http') ? 'https' : 'http') . '://' . strtolower($host);
    }

    /** Has to stand at Google letter by letter, so config.php can name it. */
    private static function callback(): string
    {
        $named = (string) Config::get('accounts.google.callback', '');
        $path = (string) parse_url((string) ($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH);
        return $named !== '' ? $named : self::origin() . preg_replace('#/web/?$#D', '/callback', $path);
    }

    // What both have in common.

    /** @param array<string,mixed> $details */
    private static function begin(string $kind, string $id, string $protected, string $install, int $seconds, array $details = [], string $email = ''): void
    {
        Db::insert('customer_challenges', [
            'public_id' => $id, 'kind' => $kind, 'email' => $email, 'email_key' => $email === '' ? '' : Customers::key($email),
            'protected_code' => $protected, 'install_hash' => $install,
            'details' => json_encode((object) $details, JSON_THROW_ON_ERROR), 'created_at' => Db::now(), 'expires_at' => Db::now($seconds),
        ]);
    }

    /** Uses up what was begun: once, in time, by the same installation. @return array<string,mixed>|null */
    private static function finish(string $kind, string $id, string $protected, ?string $install): ?array
    {
        $row = Id::is($id) ? Db::row('SELECT * FROM customer_challenges WHERE public_id = ? AND kind = ?', [$id, $kind]) : null;
        if ($row === null || !hash_equals($row['protected_code'], $protected) || ($install !== null && !hash_equals($row['install_hash'], $install))) {
            return null;
        }
        $mine = Db::run('UPDATE customer_challenges SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL AND expires_at > ?', [Db::now(), $row['id'], Db::now()])->rowCount();
        $row['details'] = (array) json_decode($row['details'], true);
        return $mine === 1 ? $row : null;
    }

    /**
     * Google knows who it is. Whose account that is depends on whether Google can also speak for the address.
     * @param array<string,mixed> $claims
     * @return array{0:array<string,mixed>,1:bool}
     */
    private static function believe(array $claims, string $install, string $campaign): array
    {
        $proof = Google::proof($claims);
        if (Customers::knows('google', $proof['subject']) || Google::isSure($claims)) {
            return Customers::enter($proof, Caller::$lang, $campaign);
        }
        // The same words whether there is an account with this address or not.
        [$id, $secret] = [Id::make(), Text::token(24)];
        self::begin('link', $id, Config::sign('link', "$id.$secret"), $install, self::LINK, $proof, $proof['email']);
        throw new Problem(409, 'prove_email', ['email' => $proof['email'], 'link' => "$id.$secret"]);
    }

    /** The number of a Google sign-in that waits for its address to be proved, if it is this one's. */
    private static function linkOf(mixed $link, string $email): ?string
    {
        $id = is_string($link) ? explode('.', $link)[0] : '';
        $row = Id::is($id) ? Db::row(
            "SELECT * FROM customer_challenges WHERE public_id = ? AND kind = 'link' AND install_hash = ? AND email_key = ? AND consumed_at IS NULL AND expires_at > ?",
            [$id, Caller::installHash(), Customers::key($email), Db::now()],
        ) : null;
        return $row !== null && hash_equals($row['protected_code'], Config::sign('link', $link)) ? $id : null;
    }

    /** The address is proved: the Google sign-in that waited for it belongs to this customer. @param array<string,mixed> $customer */
    private static function attach(array $customer, bool $isNew, string $link, string $install): void
    {
        $row = Db::row("SELECT * FROM customer_challenges WHERE public_id = ? AND kind = 'link' AND install_hash = ?", [$link, $install]);
        if ($row === null || Db::run('UPDATE customer_challenges SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL', [Db::now(), $row['id']])->rowCount() !== 1) {
            return;
        }
        try {
            Db::together(static fn() => Customers::link($customer, (array) json_decode($row['details'], true), !$isNew));
        } catch (PDOException $e) {
            // Linked in the meantime, here or to another account: then it stays where it is.
            if (!Db::isTwice($e)) {
                throw $e;
            }
        }
    }

    /**
     * Everything is proved: this installation is signed in.
     * @param array<string,mixed> $customer @param array<string,string> $device
     * @return array<string,mixed> the session answer
     */
    private static function open(array $customer, bool $isNew, string $install, array $device): array
    {
        $id = (int) $customer['id'];
        $there = Db::row('SELECT id, revoked_at FROM customer_devices WHERE customer_id = ? AND install_hash = ?', [$id, $install]);
        // A name that the customer gave it stays.
        Db::run(
            "INSERT INTO customer_devices (public_id, customer_id, install_hash, name, kind, os, app_version, first_seen_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id), name = IF(name = '', VALUES(name), name), kind = VALUES(kind), os = VALUES(os),
               app_version = VALUES(app_version), last_seen_at = VALUES(last_seen_at), revoked_at = NULL",
            [Id::make(), $id, $install, $device['name'], $device['kind'], $device['os'], $device['app_version'], Db::now(), Db::now()],
        );
        $tokens = Sessions::open($id, (int) Db::pdo()->lastInsertId());
        Db::run('UPDATE customers SET last_login_at = ? WHERE id = ?', [Db::now(), $id]);
        Events::add($id, 'signed_in', 'Signed in' . ($device['name'] !== '' ? ' on ' . $device['name'] : ''));
        if (!$isNew && ($there === null || $there['revoked_at'] !== null)) {
            Letters::newDevice($id, $device['kind'], $device['os']);
        }
        return ['isNew' => $isNew, 'customer' => Account::view(Customers::find($id))] + $tokens;
    }

    // Staying and leaving.

    /** @param array<string,mixed> $in */
    private static function token(array $in): string
    {
        return Caller::$client === 'app' ? (is_string($in['refresh'] ?? null) ? $in['refresh'] : '') : Cookies::refresh();
    }

    /** @return array<string,mixed> */
    private static function refresh(): array
    {
        return Sessions::refresh(self::token(Caller::body()));
    }

    /** @return array<string,mixed> */
    private static function out(): array
    {
        Sessions::out(self::token(Caller::body()));
        return [];
    }

    /** @return array<string,mixed> */
    private static function outAll(): array
    {
        $in = Caller::body();
        $id = (int) Caller::customer()['id'];
        $keep = ($in['keepThis'] ?? false) === true;
        // Written down only when it ended something: the page shows the last fifty, and a thief could push
        // their own sign-in off it by asking for this again and again.
        if (Sessions::endAll($id, $keep ? (int) Caller::session()['id'] : null) > 0) {
            Events::add($id, 'signed_out_all', $keep ? 'Signed out on all other devices' : 'Signed out on all devices');
        }
        if (!$keep && Caller::$client !== 'app') {
            Cookies::drop();
        }
        return [];
    }
}
