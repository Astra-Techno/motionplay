<?php
declare(strict_types=1);

namespace Site;

/** What each page of the dashboard shows, read from the database for this very person. */
final class Pages
{
    /** @param array<string,mixed> $q @param array<string,mixed> $user @return array<string,mixed> */
    public static function data(string $p, array $q, array $user): array
    {
        $id = (int) (is_scalar($q['id'] ?? null) ? $q['id'] : 0);
        $n = max(1, (int) (is_scalar($q['n'] ?? null) ? $q['n'] : 1));
        if ($part = Admin::partOf('PAGES', $p)) {
            return $part::data($p, $q, $user);
        }
        return match ($p) {
            'overview' => self::overview($q, $user),
            'leads' => self::leads($q, $user, $n),
            'lead' => self::lead($id, $user),
            'demos' => self::demos($user),
            'demo' => ['demo' => Demos::find($id, $user), 'people' => self::people()],
            'quotes' => self::quotes($user, $n),
            'quote', 'quote-print' => ['quote' => Quotes::find($id, $user)],
            'mails' => ['names' => Admin::seesCustomers($user)] + self::mails($q, $n),
            'top10' => self::top10($q),
            'people' => ['list' => Db::rows('SELECT * FROM users ORDER BY active DESC, name')],
            'settings' => ['tab' => isset(SettingsForm::TABS[$q['tab'] ?? '']) ? $q['tab'] : 'brand'],
            'audit' => self::audit($n),
            'account' => ['sessions' => Db::rows('SELECT code, device, created_at, seen_at FROM sessions WHERE user_id = ? AND ends_at > ? ORDER BY seen_at DESC', [$user['id'], Db::now()])],
            'tables' => ['open' => array_map('basename', Migrations::open())],
        };
    }

    /** People that something can be given to. @return array<int,string> */
    public static function people(): array
    {
        return array_column(Db::rows('SELECT id, name FROM users WHERE active = 1 ORDER BY name'), 'name', 'id');
    }

    /** @param array<string,mixed> $q @param array<string,mixed> $user @return array<string,mixed> */
    private static function overview(array $q, array $user): array
    {
        $days = in_array($q['days'] ?? '', ['30', '90', '365', 'all'], true) ? $q['days'] : '90';
        [$mine, $who] = Leads::mine($user);
        $from = $days === 'all' ? null : Settings::today(1 - (int) $days);
        $where = "$mine AND e.spam = 0" . ($from ? ' AND e.created_at >= ?' : '');
        $values = $from ? [...$who, Leads::utc($from)] : $who;
        $now = "$mine AND e.spam = 0 AND e.stage NOT IN ('won', 'lost')";
        $today = Settings::today();
        $link = static fn(array $f) => View::link('leads', $f + ['from' => $from]);
        $by = static fn(string $what, int $most) => Db::rows(
            "SELECT $what AS what, COUNT(*) AS n FROM enquiries e WHERE $where GROUP BY what ORDER BY n DESC, what LIMIT $most",
            $values,
        );
        $stages = array_column(Db::rows("SELECT e.stage, COUNT(*) AS n FROM enquiries e WHERE $where GROUP BY e.stage", $values), 'n', 'stage');
        $source = "CASE WHEN e.source = '' THEN '' ELSE SUBSTRING_INDEX(e.source, '/', 1) END";
        return [
            'days' => $days,
            'from' => $from,
            'total' => array_sum($stages),
            'stages' => $stages,
            'followUps' => (int) Db::value("SELECT COUNT(*) FROM enquiries e WHERE $now AND e.follow_up_on IS NOT NULL", $who),
            'demosPlanned' => (int) Db::value("SELECT COUNT(*) FROM demos d JOIN enquiries e ON e.id = d.enquiry_id WHERE $now AND d.state = 'planned' AND d.starts_at >= ?", [...$who, Db::now(-HOUR * 3)]),
            'due' => Db::rows("SELECT e.* FROM enquiries e WHERE $now AND e.follow_up_on <= ? ORDER BY e.follow_up_on, e.id LIMIT 8", [...$who, $today]),
            'waiting' => Db::rows("SELECT e.* FROM enquiries e WHERE $now AND e.stage = 'new' AND (e.follow_up_on IS NULL) ORDER BY e.id LIMIT 8", $who),
            'nextDemos' => Db::rows("SELECT d.*, e.reference, e.name, e.company FROM demos d JOIN enquiries e ON e.id = d.enquiry_id WHERE $mine AND e.spam = 0 AND d.state = 'planned' ORDER BY d.starts_at LIMIT 6", $who),
            'industries' => array_map(static fn($r) => [Labels::category($r['what']), (int) $r['n'], $link(['category' => $r['what']])], $by('e.category', 10)),
            'places' => array_map(static fn($r) => [$r['what'], (int) $r['n']], $by("CASE WHEN e.city <> '' THEN e.city WHEN e.region <> '' THEN e.region ELSE '(not given)' END", 8)),
            'forms' => array_column(Db::rows("SELECT e.form, COUNT(*) AS n FROM enquiries e WHERE $where GROUP BY e.form", $values), 'n', 'form'),
            'countries' => array_map(static fn($r) => $r['what'] === '' ? ['(not given)', (int) $r['n']] : [Labels::country($r['what']), (int) $r['n'], $link(['country' => $r['what']])], $by('e.country', 8)),
            'sources' => array_map(static fn($r) => [$r['what'] === '' ? 'Came directly' : $r['what'], (int) $r['n']], $by($source, 8)),
            'spam' => Auth::may($user, 'all') ? (int) Db::value('SELECT COUNT(*) FROM enquiries WHERE spam = 1') : 0,
            'mailProblems' => Auth::may($user, 'mails') ? (int) Db::value("SELECT COUNT(*) FROM mails WHERE state = 'failed'") : 0,
            'hints' => Auth::may($user, 'settings') ? self::hints() : [],
            'about' => self::about($user),
        ];
    }

    /**
     * Two things that have no page of their own: where to look for them. Only what this person may open.
     * @param array<string,mixed> $user @return array<string,list<array{0:string,1:string,2:string}>> what => words, link, what is there
     */
    private static function about(array $user): array
    {
        $may = static fn(array $list): array => array_values(array_map(
            static fn(array $l): array => array_slice($l, 1),
            array_filter($list, static fn(array $l): bool => $l[0] === '' || Auth::may($user, $l[0])),
        ));
        $out = [
            'Security' => $may([
                ['', 'Your account', View::link('account'), 'your second step and where you are signed in'],
                ['people', 'People', View::link('people'), 'who has access, and as what'],
                ['audit', 'Activity', View::link('audit'), 'who did what'],
            ]),
            'App versions' => $may([
                ['figures', 'Figures', View::link('figures') . '#versions', 'which ones are in use'],
                ['app-settings', 'App settings', View::link('app-settings'), 'the lowest one that may be used'],
            ]),
        ];
        return array_filter($out);
    }

    /** What an owner still has to set. @return list<array{0:string,1:string}> words, link */
    private static function hints(): array
    {
        $out = [];
        if (Actions::mayRepair()) {
            $out[] = ['The setup key is still in config.php on the server. Empty it.', ''];
        }
        if (Config::get('allow_http') && !preg_match('/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/iD', (string) ($_SERVER['HTTP_HOST'] ?? ''))) {
            $out[] = ['allow_http is on in config.php. It is only for your own computer: here it lets sign-ins travel openly. Set it to false.', ''];
        }
        if (($n = Log::today()) > 0) {
            $out[] = [($n === 1 ? 'An error was' : "$n errors were") . ' written down on the server today. The hosting\'s error log says what it was: lines that begin with [site].', ''];
        }
        if (!Config::get('accounts.two_step', true)) {
            $out[] = ['two_step is off in config.php: a password alone opens the customers\' data. Set it to true.', ''];
        }
        if (Config::get('mail.how', 'off') === 'off') {
            $out[] = ['E-mail is switched off in config.php: nobody is told about a new enquiry.', ''];
        } elseif (Settings::get('mail.to') === []) {
            $out[] = ['Nobody is told about a new enquiry yet.', View::link('settings', ['tab' => 'mail'])];
        }
        if (Settings::get('contact.whatsapp') === '') {
            $out[] = ['No WhatsApp number is set.', View::link('settings', ['tab' => 'contact'])];
        }
        return $out;
    }

    /** @param array<string,mixed> $q @param array<string,mixed> $user @return array<string,mixed> */
    private static function leads(array $q, array $user, int $n): array
    {
        [$where, $values] = Leads::filter($q, $user);
        [$mine, $who] = Leads::mine($user);
        $sort = ($q['due'] ?? '') === '1' ? 'e.follow_up_on, e.id' : 'e.id DESC';
        $clean = array_filter(array_map(Text::line(...), array_intersect_key($q, array_flip(
            ['find', 'stage', 'form', 'category', 'solution', 'setup', 'country', 'owner', 'from', 'to', 'due', 'show'],
        ))));
        return [
            'filter' => $clean,
            'n' => $n,
            'total' => (int) Db::value("SELECT COUNT(*) FROM enquiries e WHERE $where", $values),
            'list' => Db::rows(
                "SELECT e.*, u.name AS owner FROM enquiries e LEFT JOIN users u ON u.id = e.owner_id WHERE $where ORDER BY $sort LIMIT "
                    . Leads::PAGE . ' OFFSET ' . Leads::PAGE * ($n - 1),
                $values,
            ),
            'people' => self::people(),
            'countries' => array_column(Db::rows("SELECT DISTINCT e.country FROM enquiries e WHERE $mine AND e.country <> '' ORDER BY e.country", $who), 'country'),
        ];
    }

    /** @param array<string,mixed> $user @return array<string,mixed> */
    private static function lead(int $id, array $user): array
    {
        return [
            'lead' => Leads::find($id, $user),
            'events' => Db::rows('SELECT v.*, u.name AS person FROM enquiry_events v LEFT JOIN users u ON u.id = v.user_id WHERE v.enquiry_id = ? ORDER BY v.id DESC', [$id]),
            'demos' => Db::rows('SELECT d.*, u.name AS person FROM demos d LEFT JOIN users u ON u.id = d.user_id WHERE d.enquiry_id = ? ORDER BY d.starts_at DESC', [$id]),
            'quotes' => array_map(
                static fn($r) => Quotes::find((int) $r['id'], $user),
                Db::rows('SELECT id FROM quotes WHERE enquiry_id = ? ORDER BY id DESC', [$id]),
            ),
            'mails' => Db::rows('SELECT kind, state, problem, sent_at FROM mails WHERE enquiry_id = ? ORDER BY id', [$id]),
            'people' => self::people(),
        ];
    }

    /** @param array<string,mixed> $user @return array<string,mixed> */
    private static function demos(array $user): array
    {
        [$mine, $who] = Leads::mine($user);
        $sql = "SELECT d.*, e.reference, e.name AS customer, e.company, u.name AS person FROM demos d
                JOIN enquiries e ON e.id = d.enquiry_id LEFT JOIN users u ON u.id = d.user_id WHERE $mine AND e.spam = 0 AND ";
        return [
            'planned' => Db::rows("$sql d.state = 'planned' ORDER BY d.starts_at LIMIT 200", $who),
            'past' => Db::rows("$sql d.state <> 'planned' ORDER BY d.starts_at DESC LIMIT 100", $who),
        ];
    }

    /** @param array<string,mixed> $user @return array<string,mixed> */
    private static function quotes(array $user, int $n): array
    {
        [$mine, $who] = Leads::mine($user);
        $ids = Db::rows("SELECT q.id FROM quotes q JOIN enquiries e ON e.id = q.enquiry_id WHERE $mine ORDER BY q.id DESC LIMIT 25 OFFSET " . 25 * ($n - 1), $who);
        return [
            'n' => $n,
            'total' => (int) Db::value("SELECT COUNT(*) FROM quotes q JOIN enquiries e ON e.id = q.enquiry_id WHERE $mine", $who),
            'list' => array_map(static fn($r) => Quotes::find((int) $r['id'], $user), $ids),
        ];
    }

    /** @param array<string,mixed> $q @return array<string,mixed> */
    private static function mails(array $q, int $n): array
    {
        $state = in_array($q['state'] ?? '', ['failed', 'waiting', 'sent', 'off'], true) ? $q['state'] : '';
        $where = $state === '' ? '1 = 1' : 'm.state = ?';
        $values = $state === '' ? [] : [$state];
        return [
            'state' => $state,
            'n' => $n,
            'total' => (int) Db::value("SELECT COUNT(*) FROM mails m WHERE $where", $values),
            'list' => Db::rows("SELECT m.*, e.reference FROM mails m LEFT JOIN enquiries e ON e.id = m.enquiry_id WHERE $where ORDER BY m.id DESC LIMIT 50 OFFSET " . 50 * ($n - 1), $values),
        ];
    }

    /** @param array<string,mixed> $q @return array<string,mixed> */
    private static function top10(array $q): array
    {
        $now = Stars::week();
        $week = ctype_digit((string) (is_scalar($q['week'] ?? null) ? $q['week'] : '')) ? min($now, (int) $q['week']) : $now;
        return [
            'week' => $week,
            'now' => $now,
            'list' => Db::rows(
                'SELECT MIN(id) AS id, how, MIN(name) AS name, MAX(points) AS points, COUNT(*) AS rounds, MIN(hidden) AS hidden, MIN(created_at) AS created_at
                 FROM top10 WHERE week = ? GROUP BY how, top10.name ORDER BY how, MAX(points) DESC LIMIT 200',
                [$week],
            ),
        ];
    }

    /** @return array<string,mixed> */
    private static function audit(int $n): array
    {
        return [
            'n' => $n,
            'total' => (int) Db::value('SELECT COUNT(*) FROM audit'),
            'list' => Db::rows('SELECT * FROM audit ORDER BY id DESC LIMIT 50 OFFSET ' . 50 * ($n - 1)),
        ];
    }
}
