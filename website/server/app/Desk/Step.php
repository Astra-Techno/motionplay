<?php
declare(strict_types=1);

namespace Site\Desk;

use Site\{Admin, After, Audit, Auth, Config, Db, Limit, Mails, Migrations, Refused, Settings, Text, View};

use const Site\{DAY, HOUR};

/**
 * The second step of the team's sign-in: a code of six digits from an app on the phone (TOTP, RFC 6238).
 * Pages with customers' data and with switches for every app open only after it, once in each session.
 * Spare codes, shown once, help when the phone is gone; an owner can reset it for somebody else.
 */
final class Step
{
    public const PAGES = ['step' => ''];
    public const ACTIONS = ['step' => '', 'step-on' => '', 'step-off' => '', 'step-reset' => 'people'];
    public const SAID = [
        'step-off' => 'The second step is taken away. Set it up again before you open the customers\' pages.',
        'step-reset' => 'Reset. They set it up again the next time they need it, and are signed out everywhere.',
    ];
    public const MENU = [];
    public const UNDER = ['step' => 'account'];

    private const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    private const SECONDS = 30;
    private const SPARE = 8;

    /** @param array<string,mixed> $user */
    public static function done(array $user): bool
    {
        // Between an update and its step of the tables there is no column to look at yet.
        return self::ready() && Db::value(
            'SELECT 1 FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.code = ? AND s.step_at IS NOT NULL AND u.step_secret IS NOT NULL',
            [$user['code']],
        ) !== null;
    }

    private static function ready(): bool
    {
        return in_array(4, Migrations::done(), true);
    }

    public static function isOn(int $user): bool
    {
        return self::ready() && Db::value('SELECT step_secret FROM users WHERE id = ?', [$user]) !== null;
    }

    /** @param array<string,mixed> $q @param array<string,mixed> $user @return array<string,mixed> */
    public static function data(string $p, array $q, array $user): array
    {
        $row = Db::row('SELECT step_secret, step_spare FROM users WHERE id = ?', [$user['id']]);
        if ($row['step_secret'] !== null) {
            return ['on' => true, 'done' => self::done($user), 'left' => count((array) json_decode((string) $row['step_spare'], true))];
        }
        // The key that is being set up travels in the form, locked, until the first right code proves that it arrived.
        $sent = View::$typed['sealed'] ?? null;
        $key = (is_string($sent) ? self::open($sent, (int) $user['id']) : null) ?? random_bytes(20);
        $letters = self::base32($key);
        return [
            'on' => false, 'sealed' => self::seal($key, (int) $user['id']), 'key' => trim(chunk_split($letters, 4, ' ')),
            'link' => 'otpauth://totp/' . rawurlencode(Settings::brand() . ':' . $user['email']) . "?secret=$letters&issuer=" . rawurlencode(Settings::brand()),
        ];
    }

    /** @param array<string,mixed> $user @param array<string,mixed> $in @param array<string,mixed> $q */
    public static function run(string $do, array $user, array $in, array $q): void
    {
        $id = (int) $user['id'];
        switch ($do) {
            case 'step':
                self::tries($id);
                $words = Text::line($in['code'] ?? '');
                if (!self::code($id, $words) && !self::spare($id, $words, $user)) {
                    Audit::add($user, 'second step refused');
                    throw new Refused(422, 'That code is not right, or was used already. Wait for the next one.');
                }
                self::pass($user);
                $to = is_string($q['to'] ?? null) && preg_match('/^[a-z0-9-]{1,30}$/D', $q['to']) ? $q['to'] : 'account';
                Admin::go($to, ['id' => filter_var($q['id'] ?? null, FILTER_VALIDATE_INT) ?: null]);
                return;

            case 'step-on':
                self::password($user, $in);
                self::tries($id);
                $key = self::open(is_string($in['sealed'] ?? null) ? $in['sealed'] : '', $id)
                    ?? throw new Refused(422, 'This page is too old. Load it again and use the new key.');
                $at = self::match($key, Text::line($in['code'] ?? ''), 0)
                    ?? throw new Refused(422, 'That code is not right. Check that the clock of your phone sets itself, and type the code that shows now.');
                $spare = self::makeSpare();
                $mine = Db::run(
                    'UPDATE users SET step_secret = ?, step_last = ?, step_spare = ? WHERE id = ? AND step_secret IS NULL',
                    [self::seal($key, $id), $at, json_encode(array_map(static fn(string $c): string => self::protect($id, $c), $spare)), $id],
                )->rowCount();
                if ($mine !== 1) {
                    throw new Refused(422, 'It is set up already.');
                }
                self::pass($user);
                Audit::add($user, 'set up the second step');
                // Before it is set up, a password is all that a thief needs to do it in the person's place.
                Mails::add(null, 'team', $user['email'], Settings::brand() . ': the second step was set up', implode("\n\n", [
                    'A second step was set up for your sign-in to the dashboard: a code from an app on a phone.',
                    'It was not you? Then somebody knows your password. Ask an owner at once to lock you out and to reset your second step.',
                ]));
                View::$typed = [];
                Admin::showMade('step', implode("\n", $spare));
                After::answer();
                return;

            case 'step-off':
                self::password($user, $in);
                if (!self::done($user)) {
                    throw new Refused(422, 'Type a code of the second step first.');
                }
                self::clear($id);
                Audit::add($user, 'took the second step away');
                Admin::go('account', ['said' => 'step-off']);
                return;

            case 'step-reset':
                // Whoever has an owner's password only must not open another owner's door with it.
                if (Config::get('accounts.two_step', true) && !self::done($user)) {
                    Admin::go('step', ['to' => 'people']);
                    return;
                }
                $who = Db::row('SELECT * FROM users WHERE id = ?', [(int) (is_scalar($in['id'] ?? null) ? $in['id'] : 0)]) ?? throw new Refused(404, 'No such person.');
                if ((int) $who['id'] === $id) {
                    throw new Refused(422, 'Your own is on the page "Your account".');
                }
                self::clear((int) $who['id']);
                Auth::endSessions((int) $who['id']);
                Audit::add($user, 'reset somebody\'s second step', $who['email']);
                Admin::go('people', ['said' => 'step-reset']);
                return;
        }
        throw new \LogicException("no action $do");
    }

    /** Takes it away: the next visit to a page that needs it leads to setting it up. */
    public static function clear(int $user): void
    {
        Db::run('UPDATE users SET step_secret = NULL, step_last = 0, step_spare = NULL WHERE id = ?', [$user]);
        Db::run('UPDATE sessions SET step_at = NULL WHERE user_id = ?', [$user]);
    }

    private static function tries(int $user): void
    {
        Limit::hit('step', (string) $user, 6, 900);
        Limit::hit('step-day', (string) $user, 40, DAY);
    }

    /** @param array<string,mixed> $user @param array<string,mixed> $in */
    private static function password(array $user, array $in): void
    {
        Limit::hit('own-password', (string) $user['id'], 10, HOUR);
        $typed = is_string($in['old'] ?? null) ? $in['old'] : '';
        if (!password_verify($typed, (string) Db::value('SELECT password_hash FROM users WHERE id = ?', [$user['id']]))) {
            throw new Refused(422, 'Your password is not right.');
        }
    }

    /** @param array<string,mixed> $user */
    private static function pass(array $user): void
    {
        Db::run('UPDATE sessions SET step_at = ? WHERE code = ?', [Db::now(), $user['code']]);
        Limit::clear('step', (string) $user['id'], 900);
    }

    // The code from the app.

    private static function code(int $user, string $typed): bool
    {
        $row = Db::row('SELECT step_secret, step_last FROM users WHERE id = ?', [$user]);
        if ($row === null || $row['step_secret'] === null) {
            return false;
        }
        $key = self::open($row['step_secret'], $user)
            ?? throw new Refused(422, 'The secret in config.php was changed, so no code can be checked any more. Ask an owner to reset your second step.');
        $at = self::match($key, $typed, (int) $row['step_last']);
        // Each code once: of two at the same moment, one moves the mark.
        return $at !== null && Db::run('UPDATE users SET step_last = ? WHERE id = ? AND step_last < ?', [$at, $user, $at])->rowCount() === 1;
    }

    /** The half minute that this code belongs to, if it is newer than the last one used. */
    private static function match(string $key, string $typed, int $last): ?int
    {
        $typed = (string) preg_replace('/\s+/', '', $typed);
        if (!preg_match('/^\d{6}$/D', $typed)) {
            return null;
        }
        $now = intdiv(time(), self::SECONDS);
        // One before and one after: clocks differ, and typing takes time.
        foreach ([$now, $now - 1, $now + 1] as $at) {
            if ($at > $last && hash_equals(self::totp($key, $at), $typed)) {
                return $at;
            }
        }
        return null;
    }

    /** RFC 6238 and 4226, with SHA-1 and six digits: the only kind that every authenticator app knows. */
    public static function totp(string $key, int $at): string
    {
        $h = hash_hmac('sha1', pack('J', $at), $key, true);
        $from = ord($h[19]) & 0x0f;
        $n = unpack('N', substr($h, $from, 4))[1] & 0x7fffffff;
        return str_pad((string) ($n % 1_000_000), 6, '0', STR_PAD_LEFT);
    }

    public static function base32(string $bytes): string
    {
        $bits = '';
        foreach (str_split($bytes) as $b) {
            $bits .= str_pad(decbin(ord($b)), 8, '0', STR_PAD_LEFT);
        }
        return implode('', array_map(static fn(string $five): string => self::LETTERS[bindec(str_pad($five, 5, '0'))], str_split($bits, 5)));
    }

    // Spare codes.

    /** @return list<string> such as "k3f9w-7qm2x": 50 random bits each */
    private static function makeSpare(): array
    {
        $one = static fn(): string => strtolower(implode('', array_map(static fn(): string => self::LETTERS[random_int(0, 31)], range(1, 5))));
        return array_map(static fn(): string => $one() . '-' . $one(), range(1, self::SPARE));
    }

    private static function protect(int $user, string $code): string
    {
        return Config::sign('spare', "$user|" . preg_replace('/[^a-z2-7]/', '', strtolower($code)));
    }

    /** @param array<string,mixed> $user */
    private static function spare(int $id, string $typed, array $user): bool
    {
        $code = self::protect($id, $typed);
        $left = Db::together(static function () use ($id, $code): ?int {
            $there = (array) json_decode((string) Db::row('SELECT step_spare FROM users WHERE id = ? FOR UPDATE', [$id])['step_spare'], true);
            $rest = array_values(array_filter($there, static fn(mixed $one): bool => !is_string($one) || !hash_equals($one, $code)));
            if (count($rest) === count($there)) {
                return null;
            }
            Db::run('UPDATE users SET step_spare = ? WHERE id = ?', [json_encode($rest), $id]);
            return count($rest);
        });
        if ($left !== null) {
            Audit::add($user, 'used a spare code', '', "$left left");
        }
        return $left !== null;
    }

    // The key is kept locked with the server's secret: a copy of the database alone makes no codes.

    private static function seal(string $key, int $user): string
    {
        $iv = random_bytes(12);
        $tag = '';
        $box = openssl_encrypt($key, 'aes-256-gcm', self::lock(), OPENSSL_RAW_DATA, $iv, $tag, "step|$user");
        return base64_encode($iv . $tag . $box);
    }

    private static function open(string $sealed, int $user): ?string
    {
        $raw = (string) base64_decode($sealed, true);
        if (strlen($raw) !== 48) {
            return null;
        }
        $key = openssl_decrypt(substr($raw, 28), 'aes-256-gcm', self::lock(), OPENSSL_RAW_DATA, substr($raw, 0, 12), substr($raw, 12, 16), "step|$user");
        return $key === false ? null : $key;
    }

    private static function lock(): string
    {
        return hash_hmac('sha256', 'lock:step', (string) Config::get('secret'), true);
    }
}
