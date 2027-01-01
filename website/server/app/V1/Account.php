<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Db, Limit, Refused, Text};

use const Site\{HOUR};

/** What customers see and change about themselves. Each reads and writes only what hangs on their own row. */
final class Account
{
    /** @return list<array{0:string,1:string,2:callable}> */
    public static function routes(): array
    {
        return [
            ['GET', 'account', self::show(...)],
            ['PATCH', 'account', self::change(...)],
            ['DELETE', 'account', self::delete(...)],
            ['POST', 'account/delete/request', self::deleteAsk(...)],
            ['GET', 'account/devices', self::devices(...)],
            ['PATCH', 'account/devices/{id}', self::nameDevice(...)],
            ['DELETE', 'account/devices/{id}', self::dropDevice(...)],
            ['GET', 'account/history', self::history(...)],
            ['GET', 'account/export', self::export(...)],
        ];
    }

    /** As the apps see a customer. @param array<string,mixed> $c the row @return array<string,mixed> */
    public static function view(array $c): array
    {
        $id = (int) $c['id'];
        $ways = array_column(Db::rows('SELECT DISTINCT provider FROM customer_identities WHERE customer_id = ?', [$id]), 'provider');
        // Anything they were given goes before the free plan that everybody has.
        $plan = Db::row(
            "SELECT p.code, p.name FROM customer_plans cp JOIN plans p ON p.id = cp.plan_id
             WHERE cp.customer_id = ? AND cp.state = 'active' AND cp.starts_at <= ? AND (cp.ends_at IS NULL OR cp.ends_at > ?)
             ORDER BY p.code = 'free', cp.id DESC LIMIT 1",
            [$id, Db::now(), Db::now()],
        );
        $yes = static fn(mixed $v): ?bool => $v === null ? null : (bool) $v;
        return [
            'id' => $c['public_id'], 'email' => $c['email'], 'name' => $c['name'], 'picture' => $c['picture'] === '' ? null : $c['picture'],
            'lang' => $c['lang'], 'country' => $c['country'], 'marketing' => $yes($c['marketing']), 'analytics' => $yes($c['analytics']),
            'createdAt' => Id::time($c['created_at']), 'lastLoginAt' => Id::time($c['last_login_at']), 'status' => $c['status'],
            'providers' => array_values(array_intersect(['email', 'google'], $ways)),
            'plan' => $plan ?? ['code' => 'free', 'name' => 'Free'],
            'badges' => array_column(Db::rows("SELECT DISTINCT c.badge FROM cohort_members m JOIN cohorts c ON c.id = m.cohort_id WHERE m.customer_id = ? AND c.badge <> '' ORDER BY c.badge", [$id]), 'badge'),
        ];
    }

    /** @return array<string,mixed> */
    private static function show(): array
    {
        $c = Caller::customer();
        $device = Db::value('SELECT public_id FROM customer_devices WHERE id = ?', [Caller::session()['device_id']]);
        return ['customer' => self::view($c), 'device' => ['id' => $device]];
    }

    /** @return array<string,mixed> */
    private static function change(): array
    {
        $in = Caller::body();
        $c = Caller::customer();
        $set = $wrong = [];
        foreach ($in as $name => $v) {
            switch ($name) {
                case 'name':
                    $name = Text::line($v);
                    is_string($v) ? (mb_strlen($name) > 60 ? $wrong['name'] = 'too_long' : $set['name'] = $name) : $wrong['name'] = 'invalid';
                    break;
                case 'lang':
                    in_array($v, ['en', 'ta'], true) ? $set['lang'] = $v : $wrong['lang'] = 'invalid';
                    break;
                case 'country':
                    is_string($v) && preg_match('/^([A-Z]{2})?$/D', $v) ? $set['country'] = $v : $wrong['country'] = 'invalid';
                    break;
                case 'marketing':
                case 'analytics':
                    if (!is_bool($v)) {
                        $wrong[$name] = 'invalid';
                        break;
                    }
                    // When they last decided, and only then.
                    if ($c[$name] === null || (bool) $c[$name] !== $v) {
                        $set += [$name => $v, "{$name}_at" => Db::now()];
                    }
                    break;
                case 'picture':
                    // Pictures come from Google only. They can be taken away here.
                    $v === null ? $set['picture'] = '' : $wrong['picture'] = 'invalid';
                    break;
            }
        }
        if ($wrong !== []) {
            throw new Refused(422, 'invalid', $wrong);
        }
        if ($set !== []) {
            Db::update('customers', (int) $c['id'], $set + ['updated_at' => Db::now()]);
        }
        if (($set['analytics'] ?? null) === false && class_exists(Usage::class) && method_exists(Usage::class, 'forget')) {
            // A no also counts for what was there before.
            Usage::forget((int) $c['id']);
        }
        return self::show();
    }

    // Devices.

    /** @return array<string,mixed> */
    private static function devices(): array
    {
        $c = Caller::customer();
        $rows = Db::rows(self::DEVICE . ' WHERE d.customer_id = ? AND d.revoked_at IS NULL ORDER BY d.last_seen_at DESC, d.id DESC LIMIT 200', [Db::now(), $c['id']]);
        return ['items' => array_map(self::device(...), $rows)];
    }

    private const DEVICE = 'SELECT d.*, EXISTS (SELECT 1 FROM customer_sessions s WHERE s.device_id = d.id AND s.ended_at IS NULL AND s.ends_at > ?) AS signed_in FROM customer_devices d';

    /** @param array<string,mixed> $d @return array<string,mixed> */
    private static function device(array $d): array
    {
        return [
            'id' => $d['public_id'], 'name' => $d['name'], 'kind' => $d['kind'], 'os' => $d['os'], 'version' => $d['app_version'],
            'firstSeenAt' => Id::time($d['first_seen_at']), 'lastSeenAt' => Id::time($d['last_seen_at']),
            'current' => (int) $d['id'] === (int) (Caller::session()['device_id'] ?? 0), 'signedIn' => (bool) $d['signed_in'],
        ];
    }

    /** One of their own; somebody else's is not there. @return array<string,mixed> */
    private static function ownDevice(string $id): array
    {
        return Db::row(self::DEVICE . ' WHERE d.public_id = ? AND d.customer_id = ? AND d.revoked_at IS NULL', [Db::now(), $id, Caller::customer()['id']])
            ?? throw new Refused(404, 'not_found');
    }

    /** @return array<string,mixed> */
    private static function nameDevice(string $id): array
    {
        $in = Caller::body();
        $d = self::ownDevice($id);
        $name = Text::line($in['name'] ?? '');
        if ($name === '' || mb_strlen($name) > 60) {
            throw new Refused(422, 'invalid', ['name' => $name === '' ? 'required' : 'too_long']);
        }
        Db::update('customer_devices', (int) $d['id'], ['name' => $name]);
        return ['device' => self::device(['name' => $name] + $d)];
    }

    /** Ends its sessions. The same installation can sign in again, with a new proof. @return array<string,mixed> */
    private static function dropDevice(string $id): array
    {
        Caller::body();
        $d = self::ownDevice($id);
        $current = self::device($d)['current'];
        Db::together(static function () use ($d): void {
            Db::update('customer_devices', (int) $d['id'], ['revoked_at' => Db::now()]);
            Sessions::endDevice((int) $d['id']);
            Events::add((int) $d['customer_id'], 'device_removed', 'A device was signed out and removed' . ($d['name'] !== '' ? ': ' . $d['name'] : ''));
        });
        if ($current && Caller::$client !== 'app') {
            Cookies::drop();
        }
        return [];
    }

    // What is known about them, and leaving for good.

    /** @return array<string,mixed> */
    private static function history(): array
    {
        return ['items' => Events::last((int) Caller::customer()['id'])];
    }

    /** @return array<string,mixed> */
    private static function export(): array
    {
        $id = (int) Caller::customer()['id'];
        Limit::hit('export', (string) $id, 10, HOUR);
        Events::add($id, 'exported', 'All data was given out');
        return ['export' => Customers::export($id)];
    }

    /**
     * Somebody who no longer has the app, or any session, names the address instead. Nobody looks whether it
     * has an account: the answer is the same, and only the mailbox gets the code.
     * @return array<string,mixed>
     */
    private static function deleteAsk(): array
    {
        $in = Caller::body();
        if (Caller::session() === null && array_key_exists('email', $in)) {
            $email = Customers::address($in['email']) ?? throw new Refused(422, 'invalid', ['email' => 'invalid']);
            return Codes::send('delete_code', $email, ($in['lang'] ?? Caller::$lang) === 'ta' ? 'ta' : 'en');
        }
        $c = Caller::customer();
        return Codes::send('delete_code', $c['email'], $c['lang'], [], (int) $c['id']);
    }

    /** @return array<string,mixed> */
    private static function delete(): array
    {
        $in = Caller::body();
        if (Caller::session() === null && !Caller::hasTokens()) {
            // The code is the whole proof: it went to the address of the account.
            $proof = Codes::check('delete_code', $in['challenge'] ?? null, $in['code'] ?? null);
            $c = Db::row('SELECT id, status FROM customers WHERE email_key = ?', [$proof['email_key']]) ?? throw new Refused(404, 'not_found');
            if ($c['status'] !== 'active') {
                throw new Refused(403, 'suspended');
            }
            $id = (int) $c['id'];
        } else {
            $id = (int) Caller::customer()['id'];
            Codes::check('delete_code', $in['challenge'] ?? null, $in['code'] ?? null, $id);
        }
        Customers::delete($id, 'self');
        if (Caller::$client !== 'app') {
            Cookies::drop();
        }
        return ['deleted' => true];
    }
}
