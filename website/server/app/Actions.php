<?php
declare(strict_types=1);

namespace Site;

/** What the dashboard's forms do. Admin has checked the form and the role; here: whose enquiry it is. */
final class Actions
{
    /**
     * @param array<string,mixed> $user
     * @param array<string,mixed> $in
     * @param array<string,mixed> $q
     */
    public static function run(string $do, array $user, array $in, array $q): void
    {
        $id = (int) (is_scalar($in['id'] ?? null) ? $in['id'] : 0);
        $line = static fn(string $k): string => Text::line($in[$k] ?? '');
        if ($part = Admin::partOf('ACTIONS', $do)) {
            $part::run($do, $user, $in, $q);
            return;
        }
        switch ($do) {
            case 'sign-out':
                Audit::add($user, 'signed out');
                Auth::signOut();
                Admin::go('sign-in', ['said' => 'out']);
                return;

            case 'stage':
                self::lead($id, $user, static fn(array $lead) => Leads::stage($lead, $user, $line('stage'), $line('why')));
                Admin::go('lead', ['id' => $id, 'said' => 'stage']);
                return;

            case 'note':
                $words = Text::lines($in['note'] ?? '');
                if ($words === '' || mb_strlen($words) > 4000) {
                    throw new Refused(422, $words === '' ? 'Write the note first.' : 'A note can have 4000 letters.');
                }
                self::lead($id, $user, static fn(array $lead) => Leads::note((int) $lead['id'], (int) $user['id'], 'note', $words));
                Admin::go('lead', ['id' => $id, 'said' => 'note']);
                return;

            case 'follow-up':
                $day = $line('day') === '' ? null : (Leads::day($line('day')) ?? throw new Refused(422, 'That is no date.'));
                self::lead($id, $user, static function (array $lead) use ($user, $day): void {
                    if ($day !== null && !in_array($lead['stage'], Labels::OPEN, true)) {
                        throw new Refused(422, 'This enquiry is closed. Change its stage first.');
                    }
                    Leads::followUp($lead, $user, $day);
                });
                Admin::go('lead', ['id' => $id, 'said' => 'saved']);
                return;

            case 'owner':
                $to = $line('owner') === '' ? null : (int) $line('owner');
                $name = $to === null ? null : Db::value('SELECT name FROM users WHERE id = ? AND active = 1', [$to]);
                if ($to !== null && $name === null) {
                    throw new Refused(422, 'Choose somebody from the list.');
                }
                self::lead($id, $user, static function (array $lead) use ($user, $to, $name): void {
                    if ($to !== ($lead['owner_id'] === null ? null : (int) $lead['owner_id'])) {
                        Db::update('enquiries', (int) $lead['id'], ['owner_id' => $to]);
                        Leads::note((int) $lead['id'], (int) $user['id'], 'owner', $name === null ? 'Given to nobody' : "Given to $name");
                    }
                });
                Admin::go('lead', ['id' => $id, 'said' => 'saved']);
                return;

            case 'spam':
                $spam = $line('spam') === '1' ? 1 : 0;
                self::lead($id, $user, static function (array $lead) use ($user, $spam): void {
                    Db::update('enquiries', (int) $lead['id'], ['spam' => $spam]);
                    Leads::note((int) $lead['id'], (int) $user['id'], 'spam', $spam ? 'Marked as spam' : 'Not spam');
                });
                Admin::go('lead', ['id' => $id, 'said' => $spam ? 'spam' : 'not-spam']);
                return;

            case 'delete-lead':
                self::lead($id, $user, static function (array $lead) use ($user, $line): void {
                    if (strtoupper($line('reference')) !== $lead['reference']) {
                        throw new Refused(422, 'Type the reference exactly to delete the enquiry.');
                    }
                    Db::run('DELETE FROM enquiries WHERE id = ?', [$lead['id']]);
                    Audit::add($user, 'deleted an enquiry', $lead['reference']);
                });
                Admin::go('leads', ['said' => 'deleted']);
                return;

            case 'export':
                Export::send($in, $user);
                return;

            case 'demo-add':
                Demos::add($id, $user, $in);
                Admin::go('lead', ['id' => $id, 'said' => 'demo']);
                return;
            case 'demo-save':
                $lead = Demos::save($id, $user, $in);
                Admin::go('lead', ['id' => $lead, 'said' => 'saved']);
                return;

            case 'quote-add':
                Admin::go('quote', ['id' => Quotes::add($id, $user, $in)]);
                return;
            case 'quote-save':
                Quotes::save($id, $user, $in);
                Admin::go('quote', ['id' => $id, 'said' => 'saved']);
                return;
            case 'quote-state':
                Quotes::state($id, $user, $line('state'));
                Admin::go('quote', ['id' => $id, 'said' => 'saved']);
                return;

            case 'mail-again':
                Mails::again($id);
                Audit::add($user, 'sent a mail again', "mail $id");
                Admin::go('mails', ['said' => 'mail']);
                After::answer();
                return;

            case 'top10-hide':
                $hidden = $line('hidden') === '1' ? 1 : 0;
                $row = Db::row('SELECT * FROM top10 WHERE id = ?', [$id]) ?? throw new Refused(404, 'No such score.');
                // The name goes from the whole week, not only one of its rounds.
                Db::run('UPDATE top10 SET hidden = ? WHERE week = ? AND name = ?', [$hidden, $row['week'], $row['name']]);
                Audit::add($user, $hidden ? 'hid a name' : 'showed a name', 'top 10, week ' . $row['week']);
                Admin::go('top10', ['week' => $row['week'], 'said' => 'saved']);
                return;

            case 'person-add':
                $new = Auth::add($line('name'), $line('email'), $line('role'));
                Audit::add($user, 'added a person', mb_strtolower($line('email')), Labels::role($line('role')));
                Admin::showMade('people', self::linkFor($new));
                return;
            case 'person-link':
                $who = self::person($id);
                Audit::add($user, 'made a password link', $who['email']);
                Admin::showMade('people', self::linkFor($id));
                return;
            case 'person-role':
                $role = $line('role');
                if (!isset(Labels::ROLES[$role])) {
                    throw new Refused(422, 'Choose a role.');
                }
                self::keepAnOwner($id, $role === 'owner', ['role' => $role]);
                Audit::add($user, 'changed a role', self::person($id)['email'], Labels::role($role));
                Admin::go('people', ['said' => 'saved']);
                return;
            case 'person-active':
                $on = $line('active') === '1';
                if (!$on && $id === (int) $user['id']) {
                    throw new Refused(422, 'You cannot lock yourself out. Another owner can.');
                }
                self::keepAnOwner($id, $on, ['active' => (int) $on]);
                if (!$on) {
                    Auth::endSessions($id);
                    Db::run('DELETE FROM user_links WHERE user_id = ?', [$id]);
                }
                Audit::add($user, $on ? 'let a person in again' : 'locked a person out', self::person($id)['email']);
                Admin::go('people', ['said' => 'saved']);
                return;

            case 'settings':
                $tab = is_string($q['tab'] ?? null) ? $q['tab'] : 'brand';
                SettingsForm::save($tab, $in);
                Audit::add($user, 'changed settings', SettingsForm::TABS[$tab] ?? $tab);
                Admin::go('settings', ['tab' => $tab, 'currency' => $tab === 'calculator' ? $line('currency') : null, 'said' => 'saved']);
                return;
            case 'mail-test':
                Limit::hit('mail-test', (string) $user['id'], 5, HOUR);
                if (Config::get('mail.how', 'off') === 'off') {
                    throw new Refused(422, 'E-mail is switched off in config.php on the server.');
                }
                try {
                    Mailer::send($user['email'], 'Test from ' . Settings::brand(), "This mail came from the dashboard's settings page. E-mail works.");
                } catch (MailProblem $e) {
                    throw new Refused(422, 'It did not go out. ' . $e->getMessage() . '.');
                }
                Admin::go('settings', ['tab' => 'mail', 'said' => 'tested']);
                return;
            case 'tables':
                $names = Migrations::run();
                Audit::add($user, 'updated the tables', '', implode(', ', $names));
                Admin::go('overview', ['said' => 'tables']);
                return;

            case 'password':
                Limit::hit('own-password', (string) $user['id'], 10, HOUR);
                $hash = (string) Db::value('SELECT password_hash FROM users WHERE id = ?', [$user['id']]);
                if (!password_verify(self::secret($in, 'old'), $hash)) {
                    throw new Refused(422, 'Your present password is not right.');
                }
                self::twice($in);
                Auth::setPassword((int) $user['id'], self::secret($in, 'new'));
                Auth::endSessions((int) $user['id'], $user['code']);
                Auth::remember((int) $user['id']);
                Audit::add($user, 'changed their password');
                Admin::go('account', ['said' => 'password']);
                return;
            case 'end-sessions':
                Auth::endSessions((int) $user['id'], $user['code']);
                Admin::go('account', ['said' => 'ended']);
                return;
        }
        throw new \LogicException("no action $do");
    }

    /** One enquiry that this person may touch, held still while it changes. @param array<string,mixed> $user */
    private static function lead(int $id, array $user, callable $work): void
    {
        Db::together(static function () use ($id, $user, $work): void {
            $work(Leads::find($id, $user, true));
        });
    }

    /** @return array<string,mixed> */
    private static function person(int $id): array
    {
        return Db::row('SELECT * FROM users WHERE id = ?', [$id]) ?? throw new Refused(404, 'No such person.');
    }

    /** @param array<string,mixed> $set */
    private static function keepAnOwner(int $id, bool $stays, array $set): void
    {
        Db::together(static function () use ($id, $stays, $set): void {
            // All owners are held, so that two of them cannot remove each other at once.
            $others = Db::rows("SELECT id FROM users WHERE role = 'owner' AND active = 1 AND password_hash IS NOT NULL FOR UPDATE");
            if (!$stays && array_filter($others, static fn($o) => (int) $o['id'] !== $id) === []) {
                throw new Refused(422, 'This is the only owner. Make somebody else an owner first.');
            }
            self::person($id);
            Db::update('users', $id, $set);
        });
    }

    private static function linkFor(int $user): string
    {
        $host = (string) ($_SERVER['HTTP_HOST'] ?? '');
        return (Request::https() ? 'https' : 'http') . "://$host" . strtok((string) $_SERVER['REQUEST_URI'], '?')
            . '?p=password&link=' . Auth::link($user);
    }

    /** Passwords as typed: no trimming, no cleaning. @param array<string,mixed> $in */
    private static function secret(array $in, string $k): string
    {
        return is_string($in[$k] ?? null) ? $in[$k] : '';
    }

    /** @param array<string,mixed> $in */
    private static function twice(array $in): void
    {
        if (self::secret($in, 'new') !== self::secret($in, 'again')) {
            throw new Refused(422, 'The two new passwords are not the same.');
        }
    }

    // Before anybody is signed in.

    /** @param array<string,mixed> $in */
    public static function signIn(array $in): void
    {
        Auth::signIn(Text::line($in['email'] ?? ''), self::secret($in, 'password'));
        // To the enquiry that a mail pointed to, if they came for one.
        $p = $_GET['p'] ?? '';
        $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
        in_array($p, ['lead', 'demo', 'quote'], true) && $id ? Admin::go($p, ['id' => $id]) : Admin::go('overview');
    }

    /** @param array<string,mixed> $in */
    public static function choosePassword(mixed $link, array $in): void
    {
        Limit::hit('link', Request::network(), 20, HOUR);
        $who = Auth::linkOwner($link) ?? throw new Refused(404, 'This link was used already or is too old.');
        self::twice($in);
        Db::together(static function () use ($who, $in): void {
            Auth::setPassword((int) $who['id'], self::secret($in, 'new'));
            Auth::endSessions((int) $who['id']);
            Audit::add($who, 'chose a password');
        });
        Admin::go('sign-in', ['said' => 'chosen']);
    }

    /** The key in config.php is there for somebody who can write files on the hosting. */
    public static function mayRepair(): bool
    {
        return strlen((string) Config::get('setup_key', '')) >= 16;
    }

    /** Makes the tables and the first owner. With an owner there, it gives that owner a new password. @param array<string,mixed> $in */
    public static function setUp(array $in): void
    {
        $key = (string) Config::get('setup_key', '');
        if (strlen($key) < 16) {
            throw new Refused(403, 'First write a setup_key of 16 letters or more into config.php on the server.');
        }
        $ready = Migrations::done() !== [];
        if ($ready) {
            Limit::hit('setup', Request::network(), 10, HOUR);
        }
        if (!hash_equals($key, self::secret($in, 'key'))) {
            usleep(500000);
            throw new Refused(403, 'The key is not the one in config.php.');
        }
        self::twice($in);
        $name = Text::line($in['name'] ?? '');
        $email = mb_strtolower(Text::line($in['email'] ?? ''));
        if (!Text::isEmail($email)) {
            throw new Refused(422, 'That is no e-mail address.');
        }
        if ($old = Db::tooOld((string) Db::value('SELECT VERSION()'))) {
            throw new Refused(422, $old);
        }
        Migrations::run();
        if ($why = Auth::weak(self::secret($in, 'new'), $email, $name)) {
            throw new Refused(422, $why);
        }
        Db::together(static function () use ($in, $name, $email): void {
            $there = Db::row('SELECT * FROM users WHERE email = ? FOR UPDATE', [$email]);
            if ($there === null) {
                $id = Auth::add($name, $email, 'owner');
            } else {
                $id = (int) $there['id'];
                Db::update('users', $id, ['role' => 'owner', 'active' => 1]);
                Auth::endSessions($id);
                // Whoever can write files here gets in, also when the phone with the codes is gone.
                Desk\Step::clear($id);
            }
            Auth::setPassword($id, self::secret($in, 'new'));
            Audit::add(self::person($id), $there === null ? 'set up as owner' : 'got in again with the setup key');
        });
        Admin::go('sign-in', ['said' => 'ready']);
    }
}
