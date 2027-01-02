<?php
declare(strict_types=1);

namespace Site\Desk;

use Site\{Admin, Contract, Db, Leads, Refused, Settings, Text, View};
use Site\V1\{AppSettings, Caller, Cohorts, Games as Catalogue, Grants, Id, Plans};

/** The dashboard's pages about the games, plans, groups of customers and the app's remote settings. */
final class Games
{
    public const PAGES = [
        'games' => 'games', 'game' => 'games', 'plans' => 'games', 'cohorts' => 'games', 'cohort' => 'games', 'app-settings' => 'app-settings',
    ];
    public const ACTIONS = [
        'game-save' => 'games', 'plan-limits' => 'games', 'plan-missing' => 'games', 'cohort-save' => 'games', 'cohort-apply' => 'games',
        'cohort-add' => 'games', 'cohort-remove' => 'games', 'cohort-grant' => 'games', 'cohort-grant-back' => 'games',
        'app-settings-save' => 'app-settings', 'app-settings-back' => 'app-settings',
    ];
    public const SAID = [
        'game' => 'Saved. Apps get it the next time they ask.', 'same' => 'Nothing was different, so nothing was changed.', 'plan' => 'Saved.',
        'plans-given' => 'Every customer has a plan now.', 'cohort' => 'Saved.', 'cohort-filled' => 'The customers that fit are in the group.',
        'cohort-out' => 'Taken out of the group.', 'grant' => 'Given. It counts at once.', 'grant-back' => 'Taken back.',
        'app-settings' => 'Saved. Apps get it the next time they ask.', 'app-settings-back' => 'The old settings hold again, as a new version.',
    ];
    public const MENU = [['games', 'Games', 'game', 'games'], ['app-settings', 'App settings', 'switch', 'app-settings']];
    public const UNDER = ['game' => 'games', 'plans' => 'games', 'cohorts' => 'games', 'cohort' => 'games'];

    /** The pages that stand together, above each of them. */
    public const TABS = ['games' => 'Games', 'plans' => 'Plans', 'cohorts' => 'Groups of customers'];
    private const PAGE = 25;

    /** The settings in plain words: what it is called, and what it does. */
    public const WORDS = [
        'guest_play_enabled' => ['Guests may play', 'Everybody can play without an account. Switch this off together with the next one on.'],
        'login_required' => ['Everybody has to sign in before playing', 'Children too. Only possible when a way to sign in is set up.'],
        'registration_enabled' => ['New people may open an account', 'Off: only people who have an account already can sign in.'],
        'all_games_free' => ['All games are free', 'As long as subscriptions are off, every game is free anyway, with this on or off.'],
        'subscription_enabled' => ['Subscriptions', 'Premium games would need a plan. Not built yet, so it cannot be switched on.'],
        'payment_enabled' => ['Payments', 'Not built yet, so it cannot be switched on.'],
        'commercial_license_required' => ['Commercial use needs a licence', 'For studios, events and schools that earn with the games. Off means that nobody is asked, not that everybody has the right.'],
        'maintenance_mode' => ['Maintenance', 'Signing in rests for a while, for example during an update of the server. Games go on.'],
        'minimum_app_version' => ['Least version of the app', 'Older apps ask for an update and open no game. Empty: every version may play.'],
        'analytics_enabled' => ['Collect usage figures', 'Only from devices whose people agreed. Off: nothing is taken.'],
        'feedback_enabled' => ['Players can write to us', 'Help and feedback in the app. Off: nothing is taken, and nobody is asked. Answers to earlier messages can still be read.'],
        'feedback_min_rounds' => ['Ask for stars after so many rounds', 'Rounds played to the end on that device, before the menu asks for the first time.'],
        'feedback_prompt_days' => ['Ask again after so many days', 'At the earliest. Nobody is ever asked during a round, in an exhibition or in a studio.'],
        'voice_navigation_enabled' => ['Voice control can be used', 'Each device has it off until somebody switches it on there. Off here: nobody can.'],
        'gesture_navigation_enabled' => ['The menus can be used with a hand', 'Off: remote, touch and keyboard only, on every device. A raised hand still starts a round.'],
    ];

    /** @param array<string,mixed> $q @param array<string,mixed> $user @return array<string,mixed> */
    public static function data(string $p, array $q, array $user): array
    {
        $id = (int) (is_scalar($q['id'] ?? null) ? $q['id'] : 0);
        return ['typed' => View::$typed] + match ($p) {
            'games' => ['list' => Catalogue::all(), 'settings' => AppSettings::current()],
            'game' => self::game($q),
            'plans' => ['free' => Plans::free(), 'limits' => Plans::limits(Plans::free()), 'games' => self::planGames(), 'without' => Plans::without(),
                'having' => (int) Db::value("SELECT COUNT(DISTINCT customer_id) FROM customer_plans WHERE state = 'active'")],
            'cohorts' => ['list' => Cohorts::all()],
            'cohort' => self::cohort($id, $q),
            'app-settings' => self::settings(),
        };
    }

    /** @return list<string> names of the games in the free plan */
    private static function planGames(): array
    {
        $in = Plans::facts(null)['games'];
        return array_column(array_filter(Catalogue::all(), static fn($g) => in_array($g['id'], $in, true)), 'name');
    }

    /** @param array<string,mixed> $q @return array<string,mixed> */
    private static function game(array $q): array
    {
        $g = Catalogue::find(is_string($q['id'] ?? null) ? $q['id'] : '');
        $out = ['g' => $g, 'form' => $g, 'effect' => null, 'settings' => AppSettings::current(), 'stamp' => Catalogue::stamp($g)];
        if ((View::$typed['stamp'] ?? $out['stamp']) !== $out['stamp']) {
            // Somebody else was faster: show theirs, not what was typed over the old one.
            View::$typed = [];
        }
        if ((View::$typed['do'] ?? '') === 'game-save') {
            // Refused, or "show what happens": the form as it was typed, and the effect if all of it can be read.
            try {
                $new = Catalogue::validate($g['id'], self::gameFrom(View::$typed));
                $out['form'] = $new;
                $out['effect'] = $new['changed'] === [] ? null : Catalogue::effect($g['id'], $new);
            } catch (Refused) {
                $out['form'] = ['enabled' => isset(View::$typed['enabled']), 'early' => isset(View::$typed['early'])] + $g;
                return $out + ['ticked' => self::devices(View::$typed)];
            }
        }
        // An empty list means every kind, also those that come later.
        return $out + ['ticked' => $out['form']['devices'] ?: Caller::KINDS];
    }

    /** What the form of a game says, in the types of the list of games. @param array<string,mixed> $in @return array<string,mixed> */
    private static function gameFrom(array $in): array
    {
        $line = static fn(string $k): string => Text::line($in[$k] ?? '');
        $devices = self::devices($in);
        if ($devices === []) {
            throw new Refused(422, 'Choose at least one device. To stop the game everywhere, switch it off.');
        }
        return [
            'name' => $line('name'), 'nameTa' => $line('nameTa'), 'aboutEn' => $line('aboutEn'), 'aboutTa' => $line('aboutTa'),
            'enabled' => ($in['enabled'] ?? '') === '1', 'early' => ($in['early'] ?? '') === '1', 'access' => $line('access'), 'status' => $line('status'),
            'order' => ctype_digit($line('order')) && strlen($line('order')) < 6 ? (int) $line('order') : 0, 'minVersion' => $line('minVersion') === '' ? null : $line('minVersion'),
            'promoUntil' => self::dayEnd($line('promoUntil')), 'devices' => $devices,
        ];
    }

    /** @param array<string,mixed> $in @return list<string> */
    private static function devices(array $in): array
    {
        return array_values(array_intersect(Caller::KINDS, array_filter((array) ($in['devices'] ?? []), 'is_string')));
    }

    /** The end of a day in the owner's own time, as the contract writes times; '' is none. */
    public static function dayEnd(string $day): ?string
    {
        return $day === '' ? null : Id::time(Leads::utc(Leads::day($day) ?? throw new Refused(422, 'That is no date.'), 1));
    }

    /** The last day of something that ends at this moment. */
    public static function lastDay(?string $ends): string
    {
        return $ends === null ? '' : Settings::time(gmdate('Y-m-d H:i:s', (int) strtotime($ends) - 1), 'Y-m-d');
    }

    /** @param array<string,mixed> $q @return array<string,mixed> */
    private static function cohort(int $id, array $q): array
    {
        $n = max(1, (int) (is_scalar($q['n'] ?? null) ? $q['n'] : 1));
        if ($id === 0) {
            return ['c' => null, 'rule' => [], 'grants' => [], 'members' => [], 'waiting' => 0, 'n' => 1, 'size' => self::PAGE, 'games' => []];
        }
        $c = Cohorts::find($id);
        return ['c' => $c, 'rule' => $c['rule'], 'grants' => Grants::ofCohort($id), 'members' => Cohorts::members($id, ($n - 1) * self::PAGE, self::PAGE), 'waiting' => Cohorts::waiting($c),
            'n' => $n, 'size' => self::PAGE, 'games' => array_column(Catalogue::all(), 'name', 'id')];
    }

    /** @return array<string,mixed> */
    private static function settings(): array
    {
        $now = AppSettings::current();
        if ((View::$typed['do'] ?? '') === 'app-settings-save' && (View::$typed['version'] ?? '') !== (string) AppSettings::version()) {
            View::$typed = [];
        }
        $again = (View::$typed['do'] ?? '') === 'app-settings-save';
        $form = $again ? self::settingsFrom(View::$typed) : $now;
        return [
            'now' => $now, 'form' => $form, 'version' => AppSettings::version(), 'schema' => AppSettings::schema(), 'history' => AppSettings::history(),
            'taken' => $again ? AppSettings::taken($now, $form) : [], 'signIn' => AppSettings::signIn(),
            // A way back that takes something away asks again beside its own line.
            'backTo' => (View::$typed['do'] ?? '') === 'app-settings-back' ? (int) (is_scalar(View::$typed['version'] ?? null) ? View::$typed['version'] : 0) : 0,
        ];
    }

    /** @param array<string,mixed> $in @return array<string,mixed> */
    private static function settingsFrom(array $in): array
    {
        $out = [];
        foreach (AppSettings::schema() as $name => $is) {
            $v = Text::line($in[$name] ?? '');
            // What is locked has no field to press; whoever sends it all the same is refused.
            $out[$name] = match ($is['type']) {
                'boolean' => $v === '1',
                // A page that was open before this setting was there does not send it.
                'number' => !isset($in[$name]) ? AppSettings::current()[$name] : (preg_match('/^\d{1,6}$/D', $v) ? (int) $v : $v),
                default => $v === '' ? null : $v,
            };
        }
        return $out;
    }

    /** What the marks of a game come to for the people who play. @param array<string,mixed> $g @param array<string,mixed> $settings @return list<string> */
    public static function meaning(array $g, array $settings): array
    {
        if (!$g['enabled']) {
            return ['Nobody can play it.'];
        }
        if ($g['status'] === 'retired') {
            return ['Retired: nobody can play it any more.'];
        }
        $out = [];
        $open = !$settings['subscription_enabled'] || $settings['all_games_free'];
        $guests = !$settings['login_required'] && $settings['guest_play_enabled'];
        $out[] = match (true) {
            $g['early'] => 'Only customers with early access can play it.',
            $open && $g['access'] === 'premium' => 'Free for everybody: it is marked premium, but subscriptions are off.',
            $open || $g['access'] === 'free' => $guests ? 'Free for everybody, guests too.' : 'Free for everybody who signs in.',
            default => 'Only with a plan, a grant or a licence.',
        };
        $least = $g['minVersion'];
        if ($least !== null) {
            $out[] = "Apps older than $least ask for an update first.";
        }
        if ($g['devices'] !== []) {
            $out[] = 'Not on: ' . self::kinds(array_diff(Caller::KINDS, $g['devices'])) . '.';
        }
        return $out;
    }

    /** @param array<string> $kinds */
    public static function kinds(array $kinds): string
    {
        $words = Contract::file('devices')['kinds'];
        return implode(', ', array_map(static fn(string $k): string => $words[$k] ?? $k, $kinds));
    }

    /** @param array<string,mixed> $user @param array<string,mixed> $in @param array<string,mixed> $q */
    public static function run(string $do, array $user, array $in, array $q): void
    {
        $id = (int) (is_scalar($in['id'] ?? null) ? $in['id'] : 0);
        $line = static fn(string $k): string => Text::line($in[$k] ?? '');
        switch ($do) {
            case 'game-save':
                $game = $line('id');
                Catalogue::find($game);
                $new = self::gameFrom($in);
                if (isset($in['look'])) {
                    Catalogue::validate($game, $new);
                    View::$typed = $in;
                    Admin::showMade('game', 'look');
                    return;
                }
                $done = Catalogue::change($game, $new, $user, ($in['sure'] ?? '') === '1' ? $line('code') : '', $line('stamp'));
                Admin::go('game', ['id' => $game, 'said' => $done ? 'game' : 'same']);
                return;

            case 'plan-limits':
                $limits = [];
                foreach (Plans::COUNTED as $k) {
                    $limits[$k] = ctype_digit($line($k)) ? (int) $line($k) : -1;
                }
                Plans::setLimits($limits, $user);
                Admin::go('plans', ['said' => 'plan']);
                return;
            case 'plan-missing':
                Plans::giveMissing($user);
                Admin::go('plans', ['said' => 'plans-given']);
                return;

            case 'cohort-save':
                Admin::go('cohort', ['id' => Cohorts::save($id, $in, $user), 'said' => 'cohort']);
                return;
            case 'cohort-apply':
                Cohorts::apply($id, $user);
                Admin::go('cohort', ['id' => $id, 'said' => 'cohort-filled']);
                return;
            case 'cohort-add':
                Cohorts::add($id, $line('who'), $user);
                Admin::go('cohort', ['id' => $id, 'said' => 'cohort']);
                return;
            case 'cohort-remove':
                Cohorts::remove($id, $line('customer'), $user);
                Admin::go('cohort', ['id' => $id, 'said' => 'cohort-out']);
                return;
            case 'cohort-grant':
                [$type, $resource] = explode(':', $line('what')) + [1 => ''];
                $from = $line('starts') === '' ? null : Id::time(Leads::utc(Leads::day($line('starts')) ?? throw new Refused(422, 'The first day is no date.')));
                Grants::give(['cohort' => Cohorts::find($id)['id']], [
                    'type' => $type, 'resource' => $resource, 'kind' => $line('kind'), 'startsAt' => $from, 'endsAt' => self::dayEnd($line('until')), 'note' => $line('note'),
                ], $user);
                Admin::go('cohort', ['id' => $id, 'said' => 'grant']);
                return;
            case 'cohort-grant-back':
                $grant = (int) $line('grant');
                // Only one of this very group: others are on their customer's page.
                in_array($grant, array_map('intval', array_column(Grants::ofCohort($id), 'id')), true) || throw new Refused(404, 'There is no such grant.');
                Grants::revoke($grant, $user);
                Admin::go('cohort', ['id' => $id, 'said' => 'grant-back']);
                return;

            case 'app-settings-save':
                $old = AppSettings::version();
                $now = AppSettings::change(self::settingsFrom($in), $user, $line('note'), ($in['sure'] ?? '') === '1', (int) $line('version'));
                Admin::go('app-settings', ['said' => $now === $old ? 'same' : 'app-settings']);
                return;
            case 'app-settings-back':
                AppSettings::back((int) $line('version'), $user, ($in['sure'] ?? '') === '1');
                Admin::go('app-settings', ['said' => 'app-settings-back']);
                return;
        }
    }
}
