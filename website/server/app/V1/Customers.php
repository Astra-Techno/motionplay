<?php
declare(strict_types=1);

namespace Site\V1;

use PDOException;
use Site\{Audit, Config, Db, Refused, Text};

/** People with an account: who belongs to which proof, pausing, deleting, and all that is kept about them. */
final class Customers
{
    /**
     * The same mailbox written differently gives the same key. Google ignores dots and +words in its own
     * addresses; of other providers nobody knows, so there only capitals do not count.
     */
    public static function key(string $email): string
    {
        [$name, $domain] = explode('@', strtolower(trim($email)), 2) + [1 => ''];
        if ($domain === 'gmail.com' || $domain === 'googlemail.com') {
            $plain = str_replace('.', '', explode('+', $name, 2)[0]);
            return ($plain === '' ? $name : $plain) . '@gmail.com';
        }
        return "$name@$domain";
    }

    /** An address that mail can go to, as it was typed, or null. */
    public static function address(mixed $v): ?string
    {
        $v = is_string($v) ? trim($v) : '';
        // Quoted names such as "a b"@example.com are allowed by the books and used only to cause trouble. So
        // are numbers in place of a domain: root@[127.0.0.1] is a mailbox of the mail server itself.
        return Text::isEmail($v) && preg_match('/^[^"<>\s\\\\\[\]]+$/D', $v) ? $v : null;
    }

    /** Is somebody with this Google number here already? */
    public static function knows(string $provider, string $subject): bool
    {
        return Db::value('SELECT 1 FROM customer_identities WHERE provider = ? AND subject = ?', [$provider, $subject]) !== null;
    }

    /**
     * The customer that a proof belongs to; makes the account if there is none. Two at the same moment
     * give one account: the unique keys refuse the second, which then finds the first.
     *
     * @param array{provider:string,subject:string,email:string,name?:string,picture?:string} $proof the address is proved
     * @return array{0:array<string,mixed>,1:bool} the customer, and whether they are new
     */
    public static function enter(array $proof, string $lang, string $campaign = ''): array
    {
        for ($try = 1;; $try++) {
            try {
                return Db::together(static fn(): array => self::once($proof, $lang, $campaign));
            } catch (PDOException $e) {
                if ($try >= 6 || !Db::isTwice($e)) {
                    throw $e;
                }
                usleep(random_int(5_000, 30_000) * $try);
            }
        }
    }

    /** @param array<string,string> $proof @return array{0:array<string,mixed>,1:bool} */
    private static function once(array $proof, string $lang, string $campaign): array
    {
        $known = Db::row('SELECT id, customer_id FROM customer_identities WHERE provider = ? AND subject = ?', [$proof['provider'], $proof['subject']]);
        $customer = $known !== null
            ? Db::row('SELECT * FROM customers WHERE id = ?', [$known['customer_id']])
            : Db::row('SELECT * FROM customers WHERE email_key = ?', [self::key($proof['email'])]);
        if ($customer === null) {
            return [self::register($proof, $lang, $campaign), true];
        }
        if ($customer['status'] !== 'active') {
            throw new Refused(403, 'suspended');
        }
        if ($known === null) {
            self::link($customer, $proof);
        } else {
            Db::update('customer_identities', (int) $known['id'], ['last_used_at' => Db::now(), 'email' => $proof['email']]);
        }
        return [$customer, false];
    }

    /**
     * A second way to sign in. The customer hears of it, in case it was not them.
     * @param array<string,mixed> $customer @param array<string,string> $proof
     */
    public static function link(array $customer, array $proof, bool $tell = true): void
    {
        $id = (int) $customer['id'];
        Db::insert('customer_identities', [
            'customer_id' => $id, 'provider' => $proof['provider'], 'subject' => $proof['subject'], 'email' => $proof['email'],
            'created_at' => Db::now(), 'last_used_at' => Db::now(),
        ]);
        // What Google says about the person fills gaps only.
        $fill = array_filter(['name' => $customer['name'] === '' ? ($proof['name'] ?? '') : '', 'picture' => $customer['picture'] === '' ? ($proof['picture'] ?? '') : '']);
        if ($fill !== []) {
            Db::update('customers', $id, $fill + ['updated_at' => Db::now()]);
        }
        Events::add($id, 'linked_' . $proof['provider'], $proof['provider'] === 'google' ? 'Sign-in with Google was added' : 'Sign-in by e-mail was added');
        if ($tell) {
            Letters::security($id, 'linked_' . $proof['provider']);
        }
    }

    /** @param array<string,string> $proof @return array<string,mixed> */
    private static function register(array $proof, string $lang, string $campaign): array
    {
        if (!self::setting('registration_enabled', true)) {
            throw new Refused(403, 'registration_closed');
        }
        $campaign = self::campaign($campaign);
        $id = Db::insert('customers', [
            'public_id' => Id::make(), 'email' => $proof['email'], 'email_key' => self::key($proof['email']), 'email_verified_at' => Db::now(),
            'name' => $proof['name'] ?? '', 'picture' => $proof['picture'] ?? '', 'lang' => $lang === 'ta' ? 'ta' : 'en',
            'terms_version' => substr((string) Config::get('accounts.terms', ''), 0, 20), 'campaign' => $campaign,
            'created_at' => Db::now(), 'updated_at' => Db::now(),
        ]);
        Db::insert('customer_identities', [
            'customer_id' => $id, 'provider' => $proof['provider'], 'subject' => $proof['subject'], 'email' => $proof['email'],
            'created_at' => Db::now(), 'last_used_at' => Db::now(),
        ]);
        Events::add($id, 'registered', 'The account was opened');
        if (class_exists(Plans::class)) {
            Plans::assignFree($id, 'registration');
        }
        if (class_exists(Cohorts::class)) {
            Cohorts::join($id, $campaign);
        }
        Letters::welcome($id);
        return Db::row('SELECT * FROM customers WHERE id = ?', [$id]) ?? throw new \LogicException('the customer was just written');
    }

    /** Where somebody came from, as a plain word, or nothing. */
    public static function campaign(mixed $v): string
    {
        return is_string($v) && preg_match('/^[a-z0-9_-]{1,40}$/iD', $v) ? strtolower($v) : '';
    }

    /** One of the app's remote settings. */
    public static function setting(string $name, bool $other): bool
    {
        if (class_exists(AppSettings::class)) {
            return (bool) (AppSettings::current()[$name] ?? $other);
        }
        $all = json_decode((string) Db::value('SELECT value FROM app_config ORDER BY version DESC LIMIT 1'), true);
        return (bool) ($all[$name] ?? $other);
    }

    /** @return array<string,mixed> */
    public static function find(int $id): array
    {
        return Db::row('SELECT * FROM customers WHERE id = ?', [$id]) ?? throw new Refused(404, 'not_found');
    }

    // What the team can do.

    /** Nothing is deleted; they are signed out everywhere and cannot sign in. @param array<string,mixed> $by the person of the team */
    public static function suspend(int $id, string $why, array $by): void
    {
        self::pause($id, 'suspended', mb_substr(Text::line($why), 0, 200), $by);
    }

    /** @param array<string,mixed> $by */
    public static function restore(int $id, array $by, string $why = ''): void
    {
        self::pause($id, 'active', mb_substr(Text::line($why), 0, 200), $by);
    }

    /** @param array<string,mixed> $by */
    private static function pause(int $id, string $status, string $why, array $by): void
    {
        Db::together(static function () use ($id, $status, $why, $by): void {
            $customer = Db::row('SELECT * FROM customers WHERE id = ? FOR UPDATE', [$id]) ?? throw new Refused(404, 'not_found');
            if ($customer['status'] === $status) {
                return;
            }
            $off = $status === 'suspended';
            Db::run(
                'UPDATE customers SET status = ?, status_why = ?, access_version = access_version + 1, updated_at = ? WHERE id = ?',
                [$status, $off ? $why : '', Db::now(), $id],
            );
            if ($off) {
                Sessions::endAll($id, null, 'suspended');
            }
            Events::add($id, $off ? 'suspended' : 'restored', $off ? 'The account was paused' : 'The account was opened again');
            Letters::security($id, $off ? 'suspended' : 'restored');
            Audit::add($by, $off ? 'paused a customer' : 'opened a customer\'s account again', 'customer ' . $customer['public_id'], $why);
        });
    }

    /** Signs them out everywhere, for somebody who lost a device and writes to the team. @param array<string,mixed> $by */
    public static function endSessions(int $id, array $by, string $why = ''): void
    {
        $customer = self::find($id);
        Sessions::endAll($id);
        Events::add($id, 'signed_out_all', 'Signed out on all devices by our team');
        Audit::add($by, 'signed a customer out everywhere', 'customer ' . $customer['public_id'], $why);
    }

    /**
     * Ends its sessions and takes it off the list. The same installation can sign in again, with a new proof.
     * @param array<string,mixed> $device its row
     * @return bool false: somebody else did it at the same moment
     */
    public static function dropDevice(array $device, string $byWhom = ''): bool
    {
        return Db::together(static function () use ($device, $byWhom): bool {
            if (Db::run('UPDATE customer_devices SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL', [Db::now(), $device['id']])->rowCount() !== 1) {
                return false;
            }
            Sessions::endDevice((int) $device['id']);
            Events::add((int) $device['customer_id'], 'device_removed', "A device was signed out and removed$byWhom" . ($device['name'] !== '' ? ': ' . $device['name'] : ''));
            return true;
        });
    }

    /**
     * Everything about them goes at once: the tables hang on the customer's row. What stays is the day,
     * and the account's own random number. @param string $byWhom self or team
     */
    public static function delete(int $id, string $byWhom): void
    {
        Db::together(static function () use ($id, $byWhom): void {
            $customer = Db::row('SELECT * FROM customers WHERE id = ? FOR UPDATE', [$id]) ?? throw new Refused(404, 'not_found');
            // Codes that were asked for before anybody was signed in hang on the address alone.
            $keys = array_map(self::key(...), array_column(Db::rows('SELECT email FROM customer_identities WHERE customer_id = ?', [$id]), 'email'));
            foreach (array_unique([$customer['email_key'], ...$keys]) as $key) {
                Db::run('DELETE FROM customer_challenges WHERE email_key = ?', [$key]);
            }
            if (class_exists(Usage::class) && method_exists(Usage::class, 'forget')) {
                Usage::forget($id);
            }
            Db::insert('customer_deletions', [
                'public_id' => $customer['public_id'], 'by_whom' => $byWhom === 'team' ? 'team' : 'self',
                'created_on' => substr($customer['created_at'], 0, 10), 'deleted_at' => Db::now(),
            ]);
            Db::run('DELETE FROM customers WHERE id = ?', [$id]);
            Letters::goodbye($customer['email'], $customer['lang']);
        });
    }

    /** All that is kept about somebody, without our one-way codes and inner numbers. @return array<string,mixed> */
    public static function export(int $id): array
    {
        $c = self::find($id);
        $list = static fn(string $sql, array $v = []): array => array_map(
            static function (array $r): array {
                foreach ($r as $k => $x) {
                    $r[$k] = match (true) {
                        is_string($x) && preg_match('/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/D', $x) === 1 => Id::time($x),
                        $k === 'data' || $k === 'access' => json_decode((string) $x, true),
                        default => $x,
                    };
                }
                return $r;
            },
            Db::rows($sql, $v === [] ? [$id] : $v),
        );
        return [
            'madeAt' => Id::time(Db::now()),
            'account' => $list('SELECT public_id AS id, email, email_verified_at, name, picture, lang, country, status, marketing, marketing_at, analytics, analytics_at, terms_version, campaign, created_at, updated_at, last_login_at FROM customers WHERE id = ?')[0],
            'waysToSignIn' => $list('SELECT provider, email, created_at, last_used_at FROM customer_identities WHERE customer_id = ? ORDER BY id'),
            'devices' => $list('SELECT public_id AS id, name, kind, os, app_version, first_seen_at, last_seen_at, revoked_at FROM customer_devices WHERE customer_id = ? ORDER BY id'),
            'signIns' => $list('SELECT d.public_id AS device, s.client, s.created_at, s.last_used_at, s.ends_at, s.ended_at, s.ended_why FROM customer_sessions s JOIN customer_devices d ON d.id = s.device_id WHERE s.customer_id = ? ORDER BY s.id'),
            'events' => $list('SELECT what, words, created_at FROM customer_events WHERE customer_id = ? ORDER BY id'),
            'mails' => $list('SELECT recipient, subject, state, created_at, sent_at FROM mails WHERE customer_id = ? ORDER BY id'),
            'plans' => $list('SELECT p.code, p.name, cp.state, cp.source, cp.starts_at, cp.ends_at FROM customer_plans cp JOIN plans p ON p.id = cp.plan_id WHERE cp.customer_id = ? ORDER BY cp.id'),
            'groups' => $list('SELECT c.code, c.name, c.badge, m.source, m.created_at FROM cohort_members m JOIN cohorts c ON c.id = m.cohort_id WHERE m.customer_id = ? ORDER BY m.created_at'),
            'given' => $list('SELECT resource_type, resource_id, kind, source, starts_at, ends_at, revoked_at FROM grants WHERE customer_id = ? ORDER BY id'),
            'players' => $list('SELECT public_id AS id, name, avatar, age_group, lang, difficulty, access, created_at, updated_at FROM players WHERE customer_id = ? ORDER BY id'),
            'progress' => $list('SELECT p.public_id AS player, g.game_id AS game, g.data, g.updated_at FROM player_progress g JOIN players p ON p.id = g.player_id WHERE p.customer_id = ? ORDER BY p.id, g.game_id'),
            'achievements' => $list('SELECT p.public_id AS player, a.game_id AS game, a.code, a.unlocked_at FROM player_achievements a JOIN players p ON p.id = a.player_id WHERE p.customer_id = ? ORDER BY a.unlocked_at'),
            'rounds' => $list('SELECT p.public_id AS player, s.game_id AS game, s.started_at, s.ended_at, s.seconds, s.score, s.result, s.difficulty FROM play_sessions s LEFT JOIN players p ON p.id = s.player_id WHERE s.customer_id = ? ORDER BY s.started_at'),
            'feedback' => Feedback::ofCustomer($id),
            // Figures hang on a one-way code that can be made again from the customer, until they say no.
            'usage' => class_exists(Usage::class) && method_exists(Usage::class, 'customer')
                ? $list("SELECT kind, game_id AS game, device_kind, app_version, data, occurred_at FROM usage_events WHERE who_kind = 'customer' AND who = ? ORDER BY occurred_at", [Usage::customer($id)])
                : [],
        ];
    }
}
