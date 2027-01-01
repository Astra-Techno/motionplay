<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Config, Db, Limit, Log, Mailer, Refused, Request};

use const Site\{DAY, HOUR};

/**
 * Codes by e-mail: six digits that prove that somebody can read a mailbox.
 *
 * The code itself is in one place only, the mail. It is never in the database (only a one-way code made
 * with the server's secret), in a log, in `mails`, or in an answer. A code has five minutes and five tries,
 * belongs to the installation that asked for it, and works once.
 */
final class Codes
{
    /** Others may be written in config.php under accounts.codes. */
    private const LIMITS = [
        'minutes' => 5, 'againSeconds' => 60, 'tries' => 5,
        // How often a code may be asked for.
        'perAddressHour' => 6, 'perAddressDay' => 15, 'perInstallHour' => 10, 'perNetworkHour' => 120,
        // Of these, one network gets only so many. Otherwise a stranger could use all of them up, and the
        // owner of the address would get no code on a new device for the rest of the day.
        'perAddressFromNetworkHour' => 4, 'perAddressFromNetworkDay' => 8,
        // How often one may be typed for an address in a day, until a right one comes; and from one network in an hour.
        'triesPerAddressDay' => 30, 'triesPerNetworkHour' => 300, 'triesPerAddressFromNetworkDay' => 15,
    ];

    private static function most(string $what): int
    {
        return max(1, (int) Config::get("accounts.codes.$what", self::LIMITS[$what]));
    }

    /**
     * Sends a code. The answer is the same, and takes the same work, whether the address has an account or not:
     * nobody looks.
     * @param array<string,mixed> $details kept with the challenge
     * @return array<string,mixed> the answer
     */
    public static function send(string $kind, string $email, string $lang, array $details = [], ?int $customer = null): array
    {
        if (Config::get('mail.how', 'off') === 'off') {
            throw new Refused(503, 'mail_off');
        }
        $install = Caller::installHash();
        $key = Customers::key($email);
        $code = str_pad((string) random_int(0, 999_999), 6, '0', STR_PAD_LEFT);
        $challenge = self::write($kind, $email, $key, $install, $code, $details, $customer);
        try {
            $letter = Letters::code($code, $lang, self::most('minutes'), $kind === 'delete_code');
            Mailer::send($email, $letter['subject'], $letter['words'], false, $letter['html']);
        } catch (\Throwable $e) {
            // Nobody has the code. Without it there is also nothing to wait for before the next try.
            Db::run('DELETE FROM customer_challenges WHERE public_id = ?', [$challenge]);
            Log::error($e);
            throw new Refused(503, 'mail_failed');
        }
        return [
            'challenge' => $challenge, 'email' => $email, 'expiresIn' => 60 * self::most('minutes'),
            'resendIn' => self::most('againSeconds'), 'digits' => 6,
        ];
    }

    /** @param array<string,mixed> $details */
    private static function write(string $kind, string $email, string $key, string $install, string $code, array $details, ?int $customer): string
    {
        // One at a time for each address and installation, so that two requests at once give one mail.
        $lock = 'code-' . substr(Config::sign('lock', "$kind|$key|$install"), 0, 40);
        if ((int) Db::value('SELECT GET_LOCK(?, 5)', [$lock]) !== 1) {
            throw new Refused(429, 'rate_limited', [], 5);
        }
        try {
            $last = Db::value(
                'SELECT MAX(created_at) FROM customer_challenges WHERE email_key = ? AND kind = ? AND install_hash = ? AND consumed_at IS NULL',
                [$key, $kind, $install],
            );
            $wait = $last === null ? 0 : strtotime("$last UTC") + self::most('againSeconds') - time();
            if ($wait > 0) {
                throw new Refused(429, 'rate_limited', [], $wait);
            }
            $who = self::who($key, $install);
            $network = Config::sign('network', Request::network());
            Limit::hit('code-network', $network, self::most('perNetworkHour'), HOUR);
            Limit::hit('code-install', $install, self::most('perInstallHour'), HOUR);
            // These two first: what they refuse does not count against the address.
            Limit::hit('code-from-hour', "$who|$network", self::most('perAddressFromNetworkHour'), HOUR);
            Limit::hit('code-from-day', "$who|$network", self::most('perAddressFromNetworkDay'), DAY);
            Limit::hit('code-hour', $who, self::most('perAddressHour'), HOUR);
            Limit::hit('code-day', $who, self::most('perAddressDay'), DAY);
            // The newest one counts.
            Db::run(
                'UPDATE customer_challenges SET expires_at = ? WHERE email_key = ? AND kind = ? AND install_hash = ? AND consumed_at IS NULL AND expires_at > ?',
                [Db::now(), $key, $kind, $install, Db::now()],
            );
            $id = Id::make();
            Db::insert('customer_challenges', [
                'public_id' => $id, 'kind' => $kind, 'email' => $email, 'email_key' => $key,
                'protected_code' => self::protect($id, $code), 'install_hash' => $install, 'customer_id' => $customer,
                'details' => json_encode((object) $details, JSON_THROW_ON_ERROR), 'created_at' => Db::now(), 'expires_at' => Db::now(60 * self::most('minutes')),
            ]);
            return $id;
        } finally {
            Db::run('DO RELEASE_LOCK(?)', [$lock]);
        }
    }

    private static function protect(string $challenge, string $code): string
    {
        return Config::sign('code', "$challenge|$code");
    }

    /**
     * Whom a limit counts for. An installation that this very customer has used before has a count of its own:
     * strangers who ask for codes again and again cannot lock the customer out there.
     */
    private static function who(string $key, string $install): string
    {
        $known = Db::value(
            'SELECT 1 FROM customer_devices d JOIN customers c ON c.id = d.customer_id WHERE c.email_key = ? AND d.install_hash = ? AND d.revoked_at IS NULL',
            [$key, $install],
        ) !== null;
        return $known ? "$key|$install" : $key;
    }

    /**
     * Checks a code and uses it up.
     * @return array<string,mixed> the challenge's row, with `details` read
     */
    public static function check(string $kind, mixed $challenge, mixed $code, ?int $customer = null): array
    {
        // Some type it in two halves, as it is often printed.
        $code = is_string($code) ? (string) preg_replace('/\s+/', '', $code) : '';
        $wrong = array_filter([
            'challenge' => Id::is($challenge) ? null : 'invalid',
            'code' => preg_match('/^\d{6}$/D', $code) ? null : ($code === '' ? 'required' : 'invalid'),
        ]);
        if ($wrong !== []) {
            throw new Refused(422, 'invalid', $wrong);
        }
        $install = Caller::installHash();
        $network = Config::sign('network', Request::network());
        Limit::hit('code-try-network', $network, self::most('triesPerNetworkHour'), HOUR);
        $row = Db::row(
            'SELECT * FROM customer_challenges WHERE public_id = ? AND kind = ? AND install_hash = ? AND customer_id <=> ?',
            [$challenge, $kind, $install, $customer],
        );
        // One that is not there, one of another installation, and one that is too old: all the same.
        if ($row === null) {
            throw new Refused(410, 'code_expired');
        }
        // Counting is one step in the database, before anything is compared: many at once get five tries too.
        $tries = self::most('tries');
        $mine = Db::run(
            'UPDATE customer_challenges SET attempts = LAST_INSERT_ID(attempts + 1) WHERE id = ? AND consumed_at IS NULL AND expires_at > ? AND attempts < ?',
            [$row['id'], Db::now(), $tries],
        )->rowCount();
        if ($mine !== 1) {
            throw self::why((int) $row['id']);
        }
        $tried = (int) Db::pdo()->lastInsertId();
        $who = self::who($row['email_key'], $install);
        Limit::hit('code-tries-from', "$who|$network", self::most('triesPerAddressFromNetworkDay'), DAY);
        Limit::hit('code-tries', $who, self::most('triesPerAddressDay'), DAY);
        if (!hash_equals($row['protected_code'], self::protect($challenge, $code))) {
            throw new Problem(422, 'code_wrong', ['left' => max(0, $tries - $tried)]);
        }
        $used = Db::run('UPDATE customer_challenges SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL AND expires_at > ?', [Db::now(), $row['id'], Db::now()])->rowCount();
        if ($used !== 1) {
            throw self::why((int) $row['id']);
        }
        Limit::clear('code-tries', $who, DAY);
        Limit::clear('code-tries-from', "$who|$network", DAY);
        $row['details'] = (array) json_decode($row['details'], true);
        return $row;
    }

    private static function why(int $id): Refused
    {
        $row = Db::row('SELECT consumed_at, expires_at, attempts FROM customer_challenges WHERE id = ?', [$id]);
        return match (true) {
            $row === null, $row['consumed_at'] === null && $row['expires_at'] <= Db::now() => new Refused(410, 'code_expired'),
            $row['consumed_at'] !== null => new Refused(410, 'code_used'),
            default => new Refused(429, 'too_many_tries'),
        };
    }
}
