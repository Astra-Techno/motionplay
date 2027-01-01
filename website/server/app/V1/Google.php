<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Config, Log, NotReady, Refused, Text};

/**
 * Signing in with Google. The app gets an ID token from Android; a browser is sent to Google and comes back
 * (OpenID Connect with state, nonce and PKCE), so that no script of Google's runs in our pages.
 * Either way the same checks decide whether an ID token is good.
 */
final class Google
{
    private const ADDRESSES = [
        'auth' => 'https://accounts.google.com/o/oauth2/v2/auth',
        'token' => 'https://oauth2.googleapis.com/token',
        'keys' => 'https://www.googleapis.com/oauth2/v1/certs',
    ];
    /** Seconds that two clocks may differ. */
    private const LEEWAY = 60;

    public static function at(string $what): string
    {
        // The pretended Google of the tests; on a real hosting nobody can set it, not even by mistake.
        $other = Config::get('allow_http') ? Config::get("accounts.google.$what") : null;
        return is_string($other) && $other !== '' ? $other : self::ADDRESSES[$what];
    }

    private static function webId(): string
    {
        return (string) Config::get('accounts.google.web_id', '');
    }

    public static function onWeb(): bool
    {
        return self::webId() !== '' && Config::get('accounts.google.web_secret', '') !== '';
    }

    public static function inApp(): bool
    {
        return self::webId() !== '';
    }

    /**
     * Android's sign-in asks for a token made out to the web client; `app_ids` are for others of ours.
     * @return list<string>
     */
    private static function appAudiences(): array
    {
        return array_values(array_filter([self::webId(), ...(array) Config::get('accounts.google.app_ids', [])], static fn($v): bool => is_string($v) && $v !== ''));
    }

    /** @return array<string,mixed> what Google says about the person; the nonce is still to be used up */
    public static function fromApp(string $token): array
    {
        return self::claims($token, self::appAudiences());
    }

    /** Where to send the browser. */
    public static function door(string $state, string $nonce, string $verifier, string $callback, string $lang): string
    {
        return self::at('auth') . '?' . http_build_query([
            'client_id' => self::webId(), 'redirect_uri' => $callback, 'response_type' => 'code', 'scope' => 'openid email profile',
            'state' => $state, 'nonce' => $nonce, 'code_challenge' => self::code(hash('sha256', $verifier, true)), 'code_challenge_method' => 'S256',
            // People share a television and a computer: always ask which account.
            'prompt' => 'select_account', 'hl' => $lang,
        ]);
    }

    /** The browser came back with a code: exchanges it, server to server. @return array<string,mixed> */
    public static function fromWeb(string $code, string $nonce, string $verifier, string $callback): array
    {
        $got = Fetch::ask(self::at('token'), [
            'grant_type' => 'authorization_code', 'code' => $code, 'redirect_uri' => $callback, 'code_verifier' => $verifier,
            'client_id' => self::webId(), 'client_secret' => (string) Config::get('accounts.google.web_secret', ''),
        ]);
        $token = ((array) json_decode($got['body'], true))['id_token'] ?? null;
        if ($got['status'] !== 200 || !is_string($token)) {
            throw self::no("the code was not exchanged (answer {$got['status']})");
        }
        $claims = self::claims($token, [self::webId()]);
        return hash_equals($nonce, (string) ($claims['nonce'] ?? '')) ? $claims : throw self::no('another nonce');
    }

    /**
     * Only a token that Google signed, for one of our own apps, for now, and about somebody.
     * @param list<string> $audiences
     * @return array<string,mixed>
     */
    private static function claims(string $token, array $audiences): array
    {
        $parts = explode('.', $token);
        if (strlen($token) > 6000 || count($parts) !== 3) {
            throw self::no('not a token');
        }
        [$head, $body, $signature] = array_map(self::plain(...), $parts);
        $head = json_decode($head, true);
        // One way of signing only. What the token itself asks for ("none", a shared key) does not count.
        if (!is_array($head) || ($head['alg'] ?? null) !== 'RS256' || !is_string($head['kid'] ?? null) || isset($head['crit'])) {
            throw self::no('another way of signing');
        }
        $pem = GoogleKeys::pem($head['kid']) ?? throw self::no('a key that Google does not have');
        $key = openssl_pkey_get_public($pem);
        if ($key === false || (openssl_pkey_get_details($key)['type'] ?? null) !== OPENSSL_KEYTYPE_RSA) {
            throw new NotReady('a key of Google\'s could not be read');
        }
        if (openssl_verify("$parts[0].$parts[1]", $signature, $key, OPENSSL_ALGO_SHA256) !== 1) {
            throw self::no('a wrong signature');
        }
        $c = json_decode($body, true);
        $now = time();
        $why = match (true) {
            !is_array($c) => 'no claims',
            !in_array($c['iss'] ?? null, ['https://accounts.google.com', 'accounts.google.com'], true) => 'another issuer',
            !in_array($c['aud'] ?? null, $audiences, true) => 'made out to another app',
            !is_int($c['exp'] ?? null) || $c['exp'] <= $now - self::LEEWAY => 'too old',
            !is_int($c['iat'] ?? null) || $c['iat'] > $now + self::LEEWAY => 'from the future',
            !is_string($c['sub'] ?? null) || !preg_match('/^[\x21-\x7e]{1,160}$/D', $c['sub']) => 'nobody',
            Customers::address($c['email'] ?? null) === null => 'no e-mail address',
            default => null,
        };
        return $why === null ? $c : throw self::no($why);
    }

    /** Written down for whoever sets it up; the caller only hears that it did not work. */
    private static function no(string $why): Refused
    {
        Log::error(new \RuntimeException("Google sign-in refused: $why"));
        return new Refused(401, 'google_refused');
    }

    /**
     * Whether Google itself runs this mailbox. Only then is its word enough to open an account that is there
     * already: for other addresses Google checked once, years ago perhaps, and they can have a new owner.
     * @param array<string,mixed> $claims
     */
    public static function isSure(array $claims): bool
    {
        $domain = substr((string) strrchr(strtolower($claims['email']), '@'), 1);
        $workspace = is_string($claims['hd'] ?? null) ? strtolower($claims['hd']) : '';
        return in_array($claims['email_verified'] ?? null, [true, 'true'], true)
            && (in_array($domain, ['gmail.com', 'googlemail.com'], true) || $workspace === $domain);
    }

    /** @param array<string,mixed> $claims @return array{provider:string,subject:string,email:string,name:string,picture:string} */
    public static function proof(array $claims): array
    {
        $picture = is_string($claims['picture'] ?? null) ? $claims['picture'] : '';
        return [
            'provider' => 'google', 'subject' => $claims['sub'], 'email' => $claims['email'],
            'name' => mb_substr(Text::line($claims['name'] ?? ''), 0, 60),
            'picture' => preg_match('#^https://[a-z0-9-]+\.googleusercontent\.com/[\w./=~-]{1,240}$#D', $picture) ? $picture : '',
        ];
    }

    private static function plain(string $part): string
    {
        return preg_match('/^[A-Za-z0-9_-]+$/D', $part) ? (string) base64_decode(strtr($part, '-_', '+/')) : '';
    }

    public static function code(string $bytes): string
    {
        return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
    }
}
