<?php
declare(strict_types=1);

namespace Site;

/** Signing in, sessions, and who may do what. */
final class Auth
{
    public const SHORTEST = 12;
    /** Signed out after so long without a click, and in any case after so long. */
    private const IDLE = 2 * HOUR;
    private const LONGEST = 12 * HOUR;
    private const LINK = 3 * DAY;
    /** The hash of a password that nobody has. */
    private const NOBODY = '$2y$10$zlf/LgjelcBr7pebWBH1qOV4YJ12NXMKC4EzqAuOtdLK7/Z.a67sC';

    /** What each role may do; `all` means enquiries that are not given to them. */
    private const MAY = [
        'owner' => ['all', 'assign', 'export', 'delete', 'mails', 'top10', 'people', 'settings', 'audit', 'customers', 'customers-change', 'games', 'app-settings', 'news', 'figures', 'feedback'],
        'manager' => ['all', 'assign', 'export', 'mails', 'top10', 'figures', 'feedback'],
        'agent' => [],
    ];

    /** @var array<string,mixed>|null */
    private static ?array $user = null;

    /** @param array<string,mixed> $user */
    public static function may(array $user, string $what): bool
    {
        return in_array($what, self::MAY[$user['role']] ?? [], true);
    }

    private static function cookie(): string
    {
        // Browsers take a name with __Host- only over https, for this very host and all paths.
        return Config::get('allow_http') ? 'desk' : '__Host-desk';
    }

    /** @return array<string,mixed>|null the signed-in user, with form_token */
    public static function user(): ?array
    {
        if (self::$user !== null) {
            return self::$user;
        }
        $token = $_COOKIE[self::cookie()] ?? '';
        if (!is_string($token) || strlen($token) !== 43) {
            return null;
        }
        $code = hash('sha256', $token);
        $row = Db::row(
            'SELECT u.id, u.name, u.email, u.role, s.code, s.form_token, s.seen_at
             FROM sessions s JOIN users u ON u.id = s.user_id
             WHERE s.code = ? AND s.ends_at > ? AND s.seen_at > ? AND u.active = 1',
            [$code, Db::now(), Db::now(-self::IDLE)],
        );
        if ($row === null) {
            return null;
        }
        if ($row['seen_at'] < Db::now(-60)) {
            Db::run('UPDATE sessions SET seen_at = ? WHERE code = ?', [Db::now(), $code]);
        }
        return self::$user = $row;
    }

    public static function signIn(string $email, string $password): void
    {
        $email = mb_strtolower(trim($email));
        $from = Request::network();
        // Plain letters only: the database takes "ówner" for "owner", but each would be counted alone.
        if (!Text::isEmail($email)) {
            Limit::hit('sign-in-from', $from, 30, 900);
            throw new Refused(403, 'That e-mail and password do not go together.');
        }
        // By address and person, by address, and slowly for a person from everywhere.
        Limit::hit('sign-in-pair', "$from|$email", 6, 900);
        Limit::hit('sign-in-from', $from, 30, 900);
        $user = Db::row('SELECT * FROM users WHERE email = ? AND active = 1', [$email]);
        // Strangers cannot use this last limit to lock somebody out of a browser they know.
        if ($user === null || !self::isKnown($user)) {
            Limit::hit('sign-in-to', $email, 60, HOUR);
        }

        // Somebody unknown takes as long as somebody with a wrong password.
        $hash = $user['password_hash'] ?? self::NOBODY;
        $right = password_verify($password, $hash);
        if ($user === null || $user['password_hash'] === null || !$right) {
            Audit::add(null, 'sign-in refused', '', 'for ' . mb_substr($email, 0, 80));
            throw new Refused(403, 'That e-mail and password do not go together.');
        }
        if (password_needs_rehash($hash, PASSWORD_DEFAULT)) {
            Db::update('users', (int) $user['id'], ['password_hash' => password_hash($password, PASSWORD_DEFAULT)]);
        }
        Limit::clear('sign-in-pair', "$from|$email", 900);
        self::open($user);
        Audit::add($user, 'signed in');
    }

    /** A fresh session, so that one planted before the sign-in is worth nothing. @param array<string,mixed> $user */
    private static function open(array $user): void
    {
        self::signOut();
        $token = Text::token();
        Db::insert('sessions', [
            'code' => hash('sha256', $token), 'user_id' => $user['id'], 'form_token' => Text::token(),
            'device' => mb_substr(Text::line($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 160),
            'created_at' => Db::now(), 'seen_at' => Db::now(), 'ends_at' => Db::now(self::LONGEST),
        ]);
        Db::update('users', (int) $user['id'], ['last_login_at' => Db::now()]);
        self::send(self::cookie(), $token, 0);
        self::remember((int) $user['id']);
        $_COOKIE[self::cookie()] = $token;
        self::$user = null;
    }

    public static function signOut(): void
    {
        $token = $_COOKIE[self::cookie()] ?? null;
        if (is_string($token) && $token !== '') {
            Db::run('DELETE FROM sessions WHERE code = ?', [hash('sha256', $token)]);
            self::send(self::cookie(), '', 1);
        }
        unset($_COOKIE[self::cookie()]);
        self::$user = null;
    }

    /** Tells a browser in which this person has signed in before. A new password makes it worthless. @param array<string,mixed> $user */
    private static function known(array $user): string
    {
        return Config::sign('known', $user['id'] . '|' . $user['password_hash']);
    }

    public static function remember(int $user): void
    {
        self::send(self::cookie() . '-known', self::known(Db::row('SELECT * FROM users WHERE id = ?', [$user]) ?? []), time() + 365 * DAY);
    }

    /** @param array<string,mixed> $user */
    private static function isKnown(array $user): bool
    {
        $sent = $_COOKIE[self::cookie() . '-known'] ?? '';
        return is_string($sent) && hash_equals(self::known($user), $sent);
    }

    private static function send(string $name, string $value, int $until): void
    {
        setcookie($name, $value, [
            'expires' => $until, 'path' => '/', 'secure' => !Config::get('allow_http'), 'httponly' => true,
            'samesite' => 'Lax',
        ]);
    }

    /** Signs a person out everywhere, or everywhere else. */
    public static function endSessions(int $user, ?string $but = null): void
    {
        Db::run('DELETE FROM sessions WHERE user_id = ? AND code <> ?', [$user, $but ?? '']);
    }

    /** Says why a password will not do, or null. */
    public static function weak(string $password, string $email, string $name = ''): ?string
    {
        if (mb_strlen($password) < self::SHORTEST) {
            return 'Use at least ' . self::SHORTEST . ' letters. A few words in a row are easy to remember.';
        }
        // The hash reads no more than 72 bytes: longer ones would only seem stronger.
        if (strlen($password) > 72) {
            return 'That is too long. Use at most 72 letters (fewer in Tamil).';
        }
        $small = mb_strtolower($password);
        if (count(array_unique(mb_str_split($small))) < 5) {
            return 'That is too easy to guess. Mix more letters.';
        }
        foreach ([explode('@', $email)[0], $name, Settings::brand()] as $known) {
            $known = mb_strtolower(trim($known));
            if (mb_strlen($known) >= 4 && mb_strlen(str_replace($known, '', $small)) < 8) {
                return 'Do not build it from your name, your e-mail or the name of the site.';
            }
        }
        foreach (['password', 'qwerty', '123456', 'admin123', 'letmein', 'iloveyou', 'welcome'] as $common) {
            if (mb_strlen(str_replace($common, '', $small)) < 8 && str_contains($small, $common)) {
                return 'That is one of the first that others would try. Choose another one.';
            }
        }
        return null;
    }

    public static function setPassword(int $user, string $password): void
    {
        $row = Db::row('SELECT email, name FROM users WHERE id = ?', [$user]) ?? throw new Refused(404, 'No such person.');
        if ($why = self::weak($password, $row['email'], $row['name'])) {
            throw new Refused(422, $why);
        }
        Db::update('users', $user, ['password_hash' => password_hash($password, PASSWORD_DEFAULT)]);
        Db::run('DELETE FROM user_links WHERE user_id = ?', [$user]);
    }

    /** A new person, who chooses their own password by a link. */
    public static function add(string $name, string $email, string $role): int
    {
        $name = Text::line($name);
        $email = mb_strtolower(Text::line($email));
        if ($name === '' || mb_strlen($name) > 80) {
            throw new Refused(422, 'Write the name.');
        }
        if (!Text::isEmail($email)) {
            throw new Refused(422, 'That is no e-mail address.');
        }
        if (!isset(Labels::ROLES[$role])) {
            throw new Refused(422, 'Choose a role.');
        }
        try {
            return Db::insert('users', ['name' => $name, 'email' => $email, 'role' => $role, 'created_at' => Db::now()]);
        } catch (\PDOException $e) {
            throw Db::isTwice($e) ? new Refused(422, 'Somebody with this e-mail is there already.') : $e;
        }
    }

    /** A link to choose a password, good once and for three days. Older ones stop working. */
    public static function link(int $user): string
    {
        $token = Text::token();
        Db::run('DELETE FROM user_links WHERE user_id = ?', [$user]);
        Db::insert('user_links', ['code' => hash('sha256', $token), 'user_id' => $user, 'ends_at' => Db::now(self::LINK)]);
        return $token;
    }

    /** @return array<string,mixed>|null whose link it is */
    public static function linkOwner(mixed $token): ?array
    {
        return is_string($token) && strlen($token) === 43 ? Db::row(
            'SELECT u.* FROM user_links l JOIN users u ON u.id = l.user_id WHERE l.code = ? AND l.ends_at > ? AND u.active = 1',
            [hash('sha256', $token), Db::now()],
        ) : null;
    }

    public static function owners(): int
    {
        return (int) Db::value("SELECT COUNT(*) FROM users WHERE role = 'owner' AND active = 1 AND password_hash IS NOT NULL");
    }
}
