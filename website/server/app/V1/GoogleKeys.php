<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Db, NotReady, Settings};

use const Site\{DAY};

/**
 * The public keys that Google signs with. They change every few weeks; Google says how long they may be
 * kept. Kept in `settings`, where no other program of a shared hosting can put its own.
 */
final class GoogleKeys
{
    /** With good keys at hand, a strange key number makes us ask again only after so many seconds. */
    private const STRANGE = 300;
    /** After a try that failed. */
    private const AGAIN = 30;

    /** The key with this number as PEM, or null when Google has none. */
    public static function pem(string $number): ?string
    {
        $kept = self::kept();
        if (self::wants($kept, $number)) {
            // One asks, the others wait for what it brings.
            $lock = 'google-keys-' . substr(hash('sha256', (string) Db::value('SELECT DATABASE()')), 0, 20);
            Db::value('SELECT GET_LOCK(?, 10)', [$lock]);
            try {
                Settings::forget();
                $kept = self::kept();
                if (self::wants($kept, $number)) {
                    $kept = self::read($kept);
                }
            } finally {
                Db::run('DO RELEASE_LOCK(?)', [$lock]);
            }
        }
        // Google not to be reached: yesterday's keys are still better than nobody getting in.
        if ($kept['keys'] === [] || time() > $kept['until'] + DAY) {
            throw new NotReady('Google\'s keys could not be read');
        }
        return $kept['keys'][$number] ?? null;
    }

    /** @return array{keys:array<string,string>,until:int,tried:int} */
    private static function kept(): array
    {
        $k = (array) Settings::get('googleKeys');
        return ['keys' => (array) ($k['keys'] ?? []), 'until' => (int) ($k['until'] ?? 0), 'tried' => (int) ($k['tried'] ?? 0)];
    }

    /** @param array{keys:array<string,string>,until:int,tried:int} $kept */
    private static function wants(array $kept, string $number): bool
    {
        $good = $kept['keys'] !== [] && time() < $kept['until'];
        return !($good && isset($kept['keys'][$number])) && time() - $kept['tried'] >= ($good ? self::STRANGE : self::AGAIN);
    }

    /** @param array{keys:array<string,string>,until:int,tried:int} $kept @return array{keys:array<string,string>,until:int,tried:int} */
    private static function read(array $kept): array
    {
        $kept['tried'] = time();
        $got = Fetch::ask(Google::at('keys'));
        $keys = $got['status'] === 200 ? json_decode($got['body'], true) : null;
        $keys = array_filter(is_array($keys) ? $keys : [], static fn(mixed $pem): bool => is_string($pem) && str_starts_with($pem, '-----BEGIN CERTIFICATE-----'));
        if ($keys !== []) {
            $seconds = preg_match('/max-age=(\d{1,9})/', $got['cache'], $m) ? (int) $m[1] : 0;
            $kept = ['keys' => $keys, 'until' => time() + min(DAY, max(300, $seconds)), 'tried' => time()];
        }
        Settings::save('googleKeys', $kept);
        return $kept;
    }
}
