<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Admin, Audit, Auth, Db, Leads, Refused, Request};

/**
 * The dashboard's own work as JSON, for the team. It is the same sign-in as the dashboard's: its cookie, the
 * role, the second step, and for every change the form token. What a player's app or page sends (its tokens,
 * its cookies) is not even looked at here.
 *
 * It uses the functions of the dashboard's pages, so there is one set of rules. Exporting and deleting a
 * customer are not here on purpose: both belong in front of a person's eyes.
 */
final class AdminApi
{
    private const MOST = 100;
    /** What one call may do to a customer. */
    private const DEEDS = ['status', 'endSessions', 'removeDevice', 'give', 'takeBack'];

    /** @return list<array{0:string,1:string,2:callable}> */
    public static function routes(): array
    {
        $see = static fn(string $right, callable $work): callable => static fn(string ...$with): array => self::work($right, false, $work, $with);
        $do = static fn(string $right, callable $work): callable => static fn(string ...$with): array => self::work($right, true, $work, $with);
        return [
            ['GET', 'admin/customers', $see('customers', self::customers(...))],
            ['GET', 'admin/customers/{id}', $see('customers', self::customer(...))],
            ['PATCH', 'admin/customers/{id}', $do('customers-change', self::changeCustomer(...))],
            ['GET', 'admin/games', $see('games', self::games(...))],
            ['PATCH', 'admin/games/{id}', $do('games', self::changeGame(...))],
            ['GET', 'admin/plans', $see('games', self::plans(...))],
            ['GET', 'admin/analytics', $see('figures', self::analytics(...))],
            ['GET', 'admin/feedback', $see('feedback', self::feedback(...))],
            ['GET', 'admin/settings', $see('app-settings', self::settings(...))],
            ['PATCH', 'admin/settings', $do('app-settings', self::changeSettings(...))],
            ['GET', 'admin/audit-logs', $see('audit', self::audit(...))],
        ];
    }

    /** @param list<string> $with @return array<string,mixed> */
    private static function work(string $right, bool $change, callable $work, array $with): array
    {
        $user = self::enter($right, $change);
        try {
            return self::times($work($user, ...$with));
        } catch (Refused $e) {
            if (in_array('confirm', $e->fields, true)) {
                throw new Problem(409, 'confirm', ['words' => $e->getMessage()]);
            }
            // The dashboard's functions refuse in sentences. Here a program reads a code, and a person may read the sentence.
            throw !str_contains($e->getMessage(), ' ') ? $e : new Problem(
                $e->status,
                $e->status === 404 ? 'not_found' : 'invalid',
                ($e->fields === [] ? [] : ['fields' => $e->fields]) + ['words' => $e->getMessage()],
            );
        }
    }

    /** @return array<string,mixed> who of the team asks */
    private static function enter(string $right, bool $change): array
    {
        // Other addresses of ours, such as the games' own, may use the players' endpoints. Not these, not even to read.
        foreach (['Access-Control-Allow-Origin', 'Access-Control-Allow-Credentials', 'Access-Control-Expose-Headers'] as $head) {
            header_remove($head);
        }
        if (!Request::sameOrigin()) {
            throw new Refused(403, 'other_site');
        }
        $user = Auth::user() ?? throw new Refused(401, 'team_sign_in');
        $sent = $_SERVER['HTTP_X_FORM_TOKEN'] ?? '';
        if ($change && (!is_string($sent) || $user['form_token'] === '' || !hash_equals($user['form_token'], $sent))) {
            throw new Refused(403, 'form_token');
        }
        if (!Auth::may($user, $right)) {
            $change && Audit::add($user, 'refused', "api: $right");
            throw new Refused(403, 'role');
        }
        if (!Admin::stepped($user)) {
            throw new Refused(403, 'second_step');
        }
        return $user;
    }

    /** "2027-01-01 10:00:00" as it is sent, in every field that is a time. @param array<int|string,mixed> $v @return array<int|string,mixed> */
    private static function times(array $v): array
    {
        foreach ($v as $k => $x) {
            if (is_array($x)) {
                $v[$k] = self::times($x);
            } elseif (is_string($x) && is_string($k) && ($k === 'at' || str_ends_with($k, 'At')) && preg_match('/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/D', $x)) {
                $v[$k] = Id::time($x);
            }
        }
        return $v;
    }

    /** @return array{0:int,1:int} page, per */
    private static function page(): array
    {
        $number = static fn(string $k, int $other, int $most): int => is_string($_GET[$k] ?? null) && ctype_digit($_GET[$k]) ? min($most, max(1, (int) $_GET[$k])) : $other;
        return [$number('page', 1, 1_000_000), $number('per', 50, self::MOST)];
    }

    /** @param array<string,mixed> $in @param list<string> $may */
    private static function only(array $in, array $may): void
    {
        // Something that is not known is refused: left out quietly, it would look like done.
        $more = array_diff(array_map(strval(...), array_keys($in)), $may);
        if ($more !== []) {
            throw new Refused(422, 'invalid', array_fill_keys(array_map(static fn(string $k): string => mb_substr($k, 0, 40), array_slice($more, 0, 10)), 'invalid'));
        }
    }

    // Customers.

    /** @param array<string,mixed> $c @return array<string,mixed> without our inner number */
    private static function outside(array $c): array
    {
        unset($c['number']);
        return $c;
    }

    /** @return array<string,mixed> */
    private static function customers(): array
    {
        $filter = CustomerBook::filter($_GET);
        if ($filter['wrong'] !== []) {
            throw new Refused(422, 'invalid', $filter['wrong']);
        }
        $found = CustomerBook::page($filter, ...self::page());
        return ['items' => array_map(self::outside(...), $found['items'])] + $found;
    }

    /** @param array<string,mixed> $user @return array<string,mixed> */
    private static function customer(array $user, string $id): array
    {
        $one = CustomerBook::one(CustomerBook::number($id));
        return ['customer' => self::outside($one['customer']), 'groups' => array_map(self::outside(...), $one['groups'])] + $one;
    }

    /** One thing for each call, each with its reason. @param array<string,mixed> $user @return array<string,mixed> */
    private static function changeCustomer(array $user, string $id): array
    {
        $in = Request::json(4000);
        self::only($in, ['why', ...self::DEEDS]);
        $deeds = array_values(array_intersect(self::DEEDS, array_keys($in)));
        if (count($deeds) !== 1) {
            throw new Refused(422, 'One change for each call: ' . implode(', ', self::DEEDS) . '.');
        }
        $n = CustomerBook::number($id);
        $why = $in['why'] ?? '';
        $no = static fn(string $field): Refused => new Refused(422, 'invalid', [$field => 'invalid']);
        $v = $in[$deeds[0]];
        $deeds[0] === 'give' && is_array($v) && self::only($v, ['type', 'resource', 'kind', 'startsAt', 'endsAt']);
        match ($deeds[0]) {
            'status' => is_string($v) && isset(CustomerBook::STATUS[$v]) ? CustomerBook::setStatus($n, $v, $why, $user) : throw $no('status'),
            'endSessions' => $v === true ? CustomerBook::signOut($n, $why, $user) : throw $no('endSessions'),
            'removeDevice' => Id::is($v) ? CustomerBook::removeDevice($n, $v, $why, $user) : throw $no('removeDevice'),
            'give' => is_array($v) ? CustomerBook::give($n, $v, $why, $user) : throw $no('give'),
            'takeBack' => is_int($v) ? CustomerBook::takeBack($n, $v, $why, $user) : throw $no('takeBack'),
        };
        // The customer hears of some of these by mail (Router::$after is set then).
        return self::customer($user, $id);
    }

    // Games and plans.

    /** @param array<string,mixed> $g @return array<string,mixed> as it can be changed, with the stamp that a change needs */
    private static function game(array $g): array
    {
        return $g + ['stamp' => Games::stamp($g)];
    }

    /** @return array<string,mixed> */
    private static function games(): array
    {
        return ['items' => array_values(array_map(self::game(...), Games::all()))];
    }

    /** @param array<string,mixed> $user @return array<string,mixed> */
    private static function changeGame(array $user, string $id): array
    {
        $in = Request::json(8000);
        $is = Games::find($id);
        $may = ['name', 'nameTa', 'aboutEn', 'aboutTa', 'enabled', 'access', 'early', 'promoUntil', 'minVersion', 'devices', 'status', 'order'];
        self::only($in, [...$may, 'stamp', 'sure']);
        is_string($in['stamp'] ?? null) || throw new Refused(422, 'invalid', ['stamp' => 'required']);
        if (!hash_equals(Games::stamp($is), $in['stamp'])) {
            throw new Problem(409, 'changed', ['game' => self::game($is)]);
        }
        $set = array_intersect_key($in, array_flip($may));
        $sure = is_string($in['sure'] ?? null) ? $in['sure'] : '';
        $new = Games::validate($id, $set);
        $effect = $new['changed'] === [] ? null : Games::effect($id, $new);
        if ($effect !== null && $effect['loses'] && !hash_equals($effect['code'], $sure)) {
            // Somebody would lose the game: first look at what happens, then send the same again with this code as `sure`.
            throw new Problem(409, 'confirm', ['effect' => $effect]);
        }
        $done = Games::change($id, $set, $user, $sure, $in['stamp']);
        return ['changed' => $done, 'game' => self::game(Games::find($id))];
    }

    /** All of them, also those that are not offered. @return array<string,mixed> */
    private static function plans(): array
    {
        $games = [];
        foreach (Db::rows('SELECT plan_id, game_id FROM plan_games ORDER BY game_id') as $r) {
            $games[$r['plan_id']][] = $r['game_id'];
        }
        return [
            'items' => array_map(static fn(array $p): array => [
                'code' => $p['code'], 'name' => $p['name'], 'kind' => $p['kind'], 'active' => (bool) $p['active'], 'billingRequired' => (bool) $p['billing_required'],
                'allGames' => (bool) $p['all_games'], 'games' => $games[$p['id']] ?? [], 'limits' => Plans::limits($p),
                'customers' => CustomerBook::page(CustomerBook::filter(['plan' => $p['code']]), 1, 1)['total'],
            ], Db::rows('SELECT * FROM plans ORDER BY id')),
            // They are counted with the free plan above, because that is how they are treated.
            'withoutPlan' => Plans::without(),
        ];
    }

    // Figures, settings, log.

    /** @return array<string,mixed> */
    private static function analytics(): array
    {
        $own = isset($_GET['from']) || isset($_GET['to']);
        $time = Figures::time($own ? ['time' => 'own', 'from' => $_GET['from'] ?? null, 'to' => $_GET['to'] ?? null] : []);
        if ($time['problem'] !== null) {
            $bad = array_filter(['from' => $_GET['from'] ?? null, 'to' => $_GET['to'] ?? null], static fn(mixed $v): bool => Leads::day($v) === null);
            throw new Refused(422, 'invalid', array_map(static fn(mixed $v): string => $v === null ? 'required' : 'invalid', $bad) ?: ['to' => 'invalid']);
        }
        $f = Figures::all($time['from'], $time['to']);
        // Lists with names stay that also when they are empty.
        foreach (['versions', 'kinds', 'exits', 'hard'] as $k) {
            $f[$k] = $f[$k] === null ? null : (object) $f[$k];
        }
        foreach (['camera' => ['why'], 'errors' => ['where', 'codes'], 'voice' => ['results', 'said', 'langs']] as $k => $parts) {
            foreach ($f[$k] === null ? [] : $parts as $part) {
                $f[$k][$part] = (object) $f[$k][$part];
            }
        }
        return ['collecting' => Usage::on(), 'figures' => $f];
    }

    /** @return array<string,mixed> */
    private static function settings(): array
    {
        return [
            'version' => AppSettings::version(), 'settings' => AppSettings::current(),
            'locked' => array_keys(array_filter(AppSettings::schema(), static fn(array $is): bool => $is['locked'] ?? false)),
            'signIn' => AppSettings::signIn(), 'history' => AppSettings::history(),
        ];
    }

    /** @param array<string,mixed> $user @return array<string,mixed> */
    private static function changeSettings(array $user): array
    {
        $in = Request::json(4000);
        self::only($in, ['settings', 'version', 'note', 'sure']);
        $set = $in['settings'] ?? null;
        is_array($set) && $set !== [] && !array_is_list($set) || throw new Refused(422, 'invalid', ['settings' => $set === null ? 'required' : 'invalid']);
        is_int($in['version'] ?? null) || throw new Refused(422, 'invalid', ['version' => 'required']);
        if ($in['version'] !== AppSettings::version()) {
            throw new Problem(409, 'changed', self::settings());
        }
        $sure = ($in['sure'] ?? false) === true;
        // What is wrong with them comes first; then what they take away, which needs a yes.
        $new = AppSettings::validate($set, true);
        $taken = AppSettings::taken(AppSettings::current(), $new);
        if ($taken !== [] && !$sure) {
            throw new Problem(409, 'confirm', ['taken' => $taken]);
        }
        AppSettings::change($set, $user, is_string($in['note'] ?? null) ? $in['note'] : '', $sure, $in['version']);
        return self::settings();
    }

    /** Without the network addresses: whoever needs one looks at the log in the dashboard. @return array<string,mixed> */
    private static function feedback(): array
    {
        [$page, $per] = self::page();
        $found = Feedback::page($_GET, $page, $per);
        return [
            'items' => array_map(static fn(array $r): array => [
                'id' => (int) $r['id'], 'at' => $r['created_at'], 'kind' => $r['kind'], 'rating' => $r['rating'] === null ? null : (int) $r['rating'],
                'category' => $r['category'], 'game' => $r['game_id'], 'words' => $r['words'], 'state' => $r['state'], 'owner' => $r['owner'],
                'device' => $r['device_kind'], 'version' => $r['app_version'], 'wantsAnswer' => $r['customer_id'] !== null, 'details' => (object) json_decode($r['details'], true),
            ], $found['list']),
            'page' => $page, 'per' => $per, 'total' => $found['total'],
        ];
    }

    /** @return array<string,mixed> */
    private static function audit(): array
    {
        [$page, $per] = self::page();
        $total = (int) Db::value('SELECT COUNT(*) FROM audit');
        return [
            'items' => array_map(
                static fn(array $r): array => ['id' => (int) $r['id'], 'at' => $r['created_at'], 'who' => $r['who'], 'what' => $r['what'], 'about' => $r['about'], 'words' => $r['words']],
                Db::rows('SELECT id, created_at, who, what, about, words FROM audit ORDER BY id DESC LIMIT ? OFFSET ?', [$per, $per * ($page - 1)]),
            ),
            'page' => $page, 'per' => $per, 'total' => $total,
        ];
    }
}
