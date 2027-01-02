<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{AppVersion, Audit, Config, Contract, Db, Refused, Settings, Text};

/**
 * The app's remote settings (website/contracts/app-settings.json). Every change is a new row in
 * app_config, so there is a history, and a way back that is itself a new row.
 */
final class AppSettings
{
    /** @var array<string,mixed>|null */
    private static ?array $now = null;
    private static int $version = 0;

    /** @return array<string,array<string,mixed>> name => {type, default, locked?} */
    public static function schema(): array
    {
        return Contract::file('app-settings')['settings'];
    }

    /** @return array<string,mixed> */
    public static function current(): array
    {
        if (self::$now === null) {
            $row = Db::row('SELECT version, value FROM app_config ORDER BY version DESC LIMIT 1');
            self::$version = (int) ($row['version'] ?? 0);
            self::$now = self::whole($row['value'] ?? '');
        }
        return self::$now;
    }

    public static function version(): int
    {
        self::current();
        return self::$version;
    }

    /** All of them, each of its own type. What a row lacks or has wrong is the value from the contract. @return array<string,mixed> */
    private static function whole(string $json): array
    {
        $row = json_decode($json, true);
        $out = [];
        foreach (self::schema() as $name => $is) {
            $v = is_array($row) && array_key_exists($name, $row) && self::fits($is, $row[$name]) ? $row[$name] : $is['default'];
            // Locked: not even by hand in the database. There is no billing behind these yet.
            $out[$name] = ($is['locked'] ?? false) ? $is['default'] : $v;
        }
        return $out;
    }

    /** @param array<string,mixed> $is */
    private static function fits(array $is, mixed $v): bool
    {
        return match ($is['type']) {
            'boolean' => is_bool($v),
            'number' => is_int($v) && $v >= $is['range'][0] && $v <= $is['range'][1],
            default => $v === null || self::isVersion($v),
        };
    }

    public static function isVersion(mixed $v): bool
    {
        return is_string($v) && preg_match('/^\d{1,4}(\.\d{1,5}){1,2}$/D', $v) === 1;
    }

    public static function forget(): void
    {
        self::$now = null;
    }

    /** Which ways to sign in are set up on this hosting. @return array{email:bool,googleWeb:bool,googleApp:bool} */
    public static function signIn(): array
    {
        if (class_exists(SignIn::class) && method_exists(SignIn::class, 'ways')) {
            return SignIn::ways();
        }
        return ['email' => Config::get('mail.how', 'off') !== 'off', 'googleWeb' => false, 'googleApp' => false];
    }

    /**
     * Refuses what must not be saved: a wrong type, something that is not built, or settings that
     * contradict each other. Gives back all of them.
     * @param array<string,mixed> $new all or some; the others stay
     * @return array<string,mixed>
     */
    public static function validate(array $new, bool $sure = false): array
    {
        $all = array_replace(self::current(), $new);
        $no = static fn(string $name, string $why) => new Refused(422, $why, [$name => 'invalid']);
        foreach ($all as $name => $v) {
            $is = self::schema()[$name] ?? throw $no((string) $name, 'There is no such setting.');
            if (!self::fits($is, $v)) {
                throw $no($name, match ($is['type']) {
                    'version' => 'A version has to look like 1.4. Empty: every version may play.',
                    'number' => (\Site\Desk\Games::WORDS[$name][0] ?? $name) . ": a whole number from {$is['range'][0]} to {$is['range'][1]}.",
                    default => "$name is on or off.",
                });
            }
            if (($is['locked'] ?? false) && $v !== $is['default']) {
                throw $no($name, 'Subscriptions and payments cannot be switched on in this version. There is no billing behind them yet, and the customers\' move to paid plans is not built.');
            }
        }
        if ($all['login_required'] && $all['guest_play_enabled']) {
            throw $no('login_required', '"Everybody has to sign in" and "Guests may play" cannot both be on.');
        }
        $closed = $all['login_required'] || !$all['guest_play_enabled'];
        if ($closed && !in_array(true, self::signIn(), true)) {
            throw $no('login_required', 'Nobody could play: neither the sign-in by e-mail nor the one with Google is set up yet. Leave guest play on until one of them works.');
        }
        $newest = AppVersion::now()['version'];
        if (self::isVersion($newest) && Decide::older($newest, $all['minimum_app_version'])) {
            throw $no('minimum_app_version', "The newest version that people can download is $newest. Nobody could play with a higher least version.");
        }
        if ($closed && !$all['registration_enabled'] && !$sure) {
            throw new Refused(422, 'New people could neither play nor open an account: only those with an account could. Tick the confirmation if you want exactly that.', ['registration_enabled' => 'confirm']);
        }
        return $all;
    }

    /**
     * What a change takes away from people, in words. Empty: nothing.
     * @param array<string,mixed> $old @param array<string,mixed> $new
     * @return list<string>
     */
    public static function taken(array $old, array $new): array
    {
        $open = static fn(array $s): bool => !$s['login_required'] && $s['guest_play_enabled'];
        $out = [];
        if ($open($old) && !$open($new)) {
            $out[] = 'Guests cannot play any more. Everybody has to sign in first, children too.';
        }
        if (!$open($new) && !$new['registration_enabled'] && ($open($old) || $old['registration_enabled'])) {
            $out[] = 'New people can neither play nor open an account.';
        }
        $least = $new['minimum_app_version'];
        if ($least !== null && Decide::older($old['minimum_app_version'] ?? '0.0', $least)) {
            $n = Games::customersBelow($least);
            $out[] = "Apps older than $least ask for an update and open no game. " . ($n === 1 ? '1 customer' : "$n customers") . ' used such an app with their account; guests are not counted.';
        }
        if (!$old['commercial_license_required'] && $new['commercial_license_required']) {
            $out[] = 'Businesses without a licence cannot use the commercial mode.';
        }
        if (!$old['maintenance_mode'] && $new['maintenance_mode']) {
            $out[] = 'Nobody can sign in until you switch it off again. Games go on.';
        }
        return $out;
    }

    /**
     * @param array<string,mixed> $new all or some of the settings
     * @param array<string,mixed> $user who does it
     * @param int|null $from the version the change was made from: refused when somebody else was faster
     * @return int the version that holds now
     */
    public static function change(array $new, array $user, string $note = '', bool $sure = false, ?int $from = null): int
    {
        return self::write(static fn(): array => $new, $user, $note, $sure, $from);
    }

    /** Makes an old version the newest one again, with the same checks. @param array<string,mixed> $user */
    public static function back(int $version, array $user, bool $sure = false): int
    {
        return self::write(static function () use ($version): array {
            $value = Db::value('SELECT value FROM app_config WHERE version = ?', [$version]);
            return self::whole((string) ($value ?? throw new Refused(404, 'There is no such version of the settings.')));
        }, $user, "Back to version $version", $sure, null);
    }

    /** @param callable():array<string,mixed> $make @param array<string,mixed> $user */
    private static function write(callable $make, array $user, string $note, bool $sure, ?int $from): int
    {
        return Db::together(static function () use ($make, $user, $note, $sure, $from): int {
            // One after the other: the second sees what the first did.
            $last = (int) Db::value('SELECT version FROM app_config ORDER BY version DESC LIMIT 1 FOR UPDATE');
            self::forget();
            if ($from !== null && $from !== $last) {
                throw new Refused(422, 'Somebody changed the settings in the meantime. Look at them again, then make your change once more.');
            }
            $old = self::current();
            $new = self::validate($make(), $sure);
            $words = self::differences($old, $new);
            if ($words === []) {
                return $last;
            }
            $taken = self::taken($old, $new);
            if ($taken !== [] && !$sure) {
                throw new Refused(422, 'This takes something away: ' . implode(' ', $taken) . ' Tick the confirmation to save it.', ['sure' => 'confirm']);
            }
            $version = Db::insert('app_config', [
                'value' => json_encode($new, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR), 'note' => mb_substr(Text::line($note), 0, 200),
                'made_by' => $user['id'] ?? null, 'created_at' => Db::now(),
            ]);
            Audit::add($user, 'changed the app settings', "version $version", implode(', ', $words));
            self::forget();
            return $version;
        });
    }

    /** @param array<string,mixed> $old @param array<string,mixed> $new @return list<string> such as "login_required: off to on" */
    public static function differences(array $old, array $new): array
    {
        $say = static fn(mixed $v): string => is_bool($v) ? ($v ? 'on' : 'off') : (string) ($v ?? 'none');
        $out = [];
        foreach ($new as $name => $v) {
            if ($v !== $old[$name]) {
                $out[] = "$name: {$say($old[$name])} to {$say($v)}";
            }
        }
        return $out;
    }

    /** The newest first. @return list<array{version:int,at:string,by:string,note:string,changes:list<string>,values:array<string,mixed>}> */
    public static function history(int $most = 30): array
    {
        $rows = Db::rows(
            'SELECT a.version, a.value, a.note, a.created_at, u.name FROM app_config a LEFT JOIN users u ON u.id = a.made_by ORDER BY a.version DESC LIMIT ?',
            [$most + 1],
        );
        $out = [];
        foreach ($rows as $i => $r) {
            if ($i === $most) {
                break;
            }
            $values = self::whole($r['value']);
            $out[] = [
                'version' => (int) $r['version'], 'at' => $r['created_at'], 'by' => (string) $r['name'], 'note' => $r['note'],
                'changes' => isset($rows[$i + 1]) ? self::differences(self::whole($rows[$i + 1]['value']), $values) : [], 'values' => $values,
            ];
        }
        return $out;
    }
}
