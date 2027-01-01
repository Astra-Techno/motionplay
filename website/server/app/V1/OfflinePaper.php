<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Config, Log};

use const Site\DAY;

/**
 * A signed document that says what a customer may play on one device without the internet: a compact
 * JWS with ES256 (docs/account-growth-platform/OFFLINE_ACCESS.md). The app holds only the public key.
 * Without a private key on the server there is no document, and nothing else is missing.
 */
final class OfflinePaper
{
    public static function days(): int
    {
        return max(1, min(365, (int) Config::get('accounts.offline_days', 30)));
    }

    /**
     * @param array<string,mixed> $customer the row
     * @param string $install the installation's own number, which the app compares with its own
     * @param array<string,mixed> $has from `Entitlements::getEffectiveEntitlements`
     */
    public static function make(array $customer, string $install, array $has): ?string
    {
        $key = self::key();
        if ($key === null || $customer['status'] !== 'active' || !Id::is($install)) {
            return null;
        }
        $now = time();
        $ends = $now + DAY * self::days();
        $list = ['games' => [], 'features' => []];
        foreach ($list as $what => $_) {
            foreach ($has[$what] as $name => $d) {
                // "Nobody asks for a licence" is no right that anybody could show.
                if (!$d['allowed'] || $d['detail'] === 'not_enforced') {
                    continue;
                }
                $list[$what][] = (string) $name;
                // Nothing in the document may last longer than what it stands on.
                $ends = min($ends, isset($d['until']) ? (int) strtotime($d['until']) : $ends);
            }
        }
        return self::sign([
            'iss' => 'movenwow-access', 'sub' => $customer['public_id'], 'dev' => $install, 'ver' => $has['version'],
            'games' => $list['games'], 'features' => $list['features'], 'iat' => $now, 'exp' => $ends,
        ], $key);
    }

    /** @param array<string,mixed> $says */
    public static function sign(array $says, \OpenSSLAsymmetricKey $key): string
    {
        $head = ['alg' => 'ES256', 'typ' => 'JWT', 'kid' => self::kid(self::jwk($key))];
        $text = self::b64((string) json_encode($head)) . '.' . self::b64((string) json_encode($says, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
        if (!openssl_sign($text, $der, $key, OPENSSL_ALGO_SHA256)) {
            throw new \RuntimeException('could not sign');
        }
        return $text . '.' . self::b64(self::raw($der));
    }

    /** OpenSSL wraps the two numbers of a signature (DER); a JWS wants them bare, 32 bytes each. */
    public static function raw(string $der): string
    {
        $at = 2;
        $out = '';
        for ($i = 0; $i < 2; $i++) {
            $long = ord($der[$at + 1]);
            $out .= str_pad(ltrim(substr($der, $at + 2, $long), "\0"), 32, "\0", STR_PAD_LEFT);
            $at += 2 + $long;
        }
        return $out;
    }

    /** The private key from the file that config.php names, or null. */
    private static function key(): ?\OpenSSLAsymmetricKey
    {
        $file = (string) Config::get('accounts.offline_key', '');
        if ($file === '') {
            return null;
        }
        $key = is_file($file) ? openssl_pkey_get_private((string) file_get_contents($file)) : false;
        if ($key === false || !self::fits($key)) {
            Log::error(new \RuntimeException('accounts.offline_key in config.php names no private P-256 key: no offline documents'));
            return null;
        }
        return $key;
    }

    private static function fits(\OpenSSLAsymmetricKey $key): bool
    {
        return (openssl_pkey_get_details($key)['ec']['curve_name'] ?? '') === 'prime256v1';
    }

    /** The public half, as the app keeps it. @return array{kty:string,crv:string,x:string,y:string} */
    public static function jwk(\OpenSSLAsymmetricKey $key): array
    {
        $ec = self::fits($key) ? openssl_pkey_get_details($key)['ec'] : throw new \LogicException('not a P-256 key');
        $n = static fn(string $v): string => self::b64(str_pad($v, 32, "\0", STR_PAD_LEFT));
        return ['kty' => 'EC', 'crv' => 'P-256', 'x' => $n($ec['x']), 'y' => $n($ec['y'])];
    }

    /** A name for the key made of the key itself (RFC 7638), so that nobody has to invent one. @param array<string,string> $jwk */
    public static function kid(array $jwk): string
    {
        return substr(self::b64(hash('sha256', (string) json_encode(['crv' => $jwk['crv'], 'kty' => $jwk['kty'], 'x' => $jwk['x'], 'y' => $jwk['y']]), true)), 0, 16);
    }

    private static function b64(string $v): string
    {
        return rtrim(strtr(base64_encode($v), '+/', '-_'), '=');
    }
}
