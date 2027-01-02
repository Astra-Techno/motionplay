<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Audit, Auth, Contract, Db, Leads, Limit, Refused, Request, Text};

use const Site\{DAY, HOUR};

/**
 * What players tell us, and the answers they get (docs/movenwow-connect/CUSTOMER_FEEDBACK.md).
 *
 * Anybody may write, without an account. It hangs on an account only when somebody signed in asks for an
 * answer. Of a child there are only the stars, the kind and the day.
 */
final class Feedback
{
    /** In words, for the dashboard. */
    public const KINDS = ['rating' => 'Rating', 'problem' => 'Problem', 'idea' => 'Idea', 'game_idea' => 'Idea for a game', 'help' => 'Asks for help'];
    public const CATEGORIES = [
        'tracking' => 'Tracking', 'camera' => 'Camera', 'difficulty' => 'Difficulty', 'performance' => 'Smoothness', 'instructions' => 'Instructions',
        'voice' => 'Voice', 'gestures' => 'Gestures', 'stability' => 'Crashes', 'game_idea' => 'New games', 'feature' => 'New features',
        'hardware' => 'Devices', 'account' => 'Account', 'general' => 'General',
    ];
    public const STATES = [
        'new' => 'New', 'reviewed' => 'Reviewed', 'assigned' => 'Assigned', 'investigating' => 'Investigating', 'planned' => 'Planned',
        'in_progress' => 'In progress', 'resolved' => 'Resolved', 'closed' => 'Closed',
    ];
    /** Nobody has to work on these any more. */
    public const DONE = ['resolved', 'closed'];
    /** Months without anything new, after which a message is deleted. */
    public const KEEP_MONTHS = 24;

    /** @return list<array{0:string,1:string,2:callable}> */
    public static function routes(): array
    {
        return [
            ['POST', 'feedback', self::add(...)],
            ['GET', 'account/feedback', self::mine(...)],
            ['GET', 'account/feedback/{id}', self::one(...)],
            ['POST', 'account/feedback/{id}/reply', self::reply(...)],
            ['POST', 'account/feedback/{id}/close', self::close(...)],
        ];
    }

    /** @return array<string,mixed> */
    private static function rules(): array
    {
        return Contract::file('feedback');
    }

    /** @return array<string,mixed> */
    private static function add(): array
    {
        $rules = self::rules();
        $in = Caller::body($rules['limits']['bytes']);
        $install = Caller::installHash();
        if (AppSettings::current()['feedback_enabled'] !== true) {
            throw new Refused(403, 'feedback_off');
        }
        $session = Caller::session();
        $wants = ($in['answer'] ?? false) === true;
        if ($wants && $session === null) {
            // Their short token may be over; then the app gets a new one and sends it again.
            throw new Refused(401, 'sign_in');
        }
        Limit::hit('feedback-install', $install, 20, DAY);
        Limit::hit('feedback-network', Request::network(), 100, HOUR);

        $child = ($in['child'] ?? false) === true;
        $wrong = [];
        $pick = static function (string $name, array $of, string $instead = '') use ($in, &$wrong): string {
            $v = $in[$name] ?? $instead;
            if (!is_string($v) || ($v !== $instead && !in_array($v, $of, true)) || ($v === '' && $instead === '' && $name === 'kind')) {
                $wrong[$name] = 'invalid';
                return '';
            }
            return $v;
        };
        $id = is_string($in['id'] ?? null) ? $in['id'] : '';
        Id::is($id) || $wrong['id'] = 'invalid';
        $kind = $pick('kind', $rules['kinds']);
        $category = $pick('category', $rules['categories'], 'general');
        $game = $pick('game', array_keys(Progress::games()));
        $rating = $in['rating'] ?? null;
        $rating === null || (is_int($rating) && $rating >= 1 && $rating <= count($rules['ratings'])) || $wrong['rating'] = 'invalid';
        $words = is_string($in['words'] ?? '') ? Text::lines($in['words'] ?? '') : '';
        is_string($in['words'] ?? '') || $wrong['words'] = 'invalid';
        mb_strlen($words) <= $rules['limits']['words'] || $wrong['words'] = 'too_long';
        $details = $in['details'] ?? [];
        is_array($details) && Usage::fits($details, $rules['details']) || $wrong['details'] = 'invalid';
        if ($wrong === []) {
            $kind === 'rating' && $rating === null && $wrong['rating'] = 'required';
            $kind !== 'rating' && $words === '' && !$child && $wrong['words'] = 'required';
            $child && $wants && $wrong['answer'] = 'child';
        }
        if ($wrong !== []) {
            throw new Refused(422, 'invalid', $wrong);
        }
        // A customer whose account is paused can still say something, but there is nowhere to answer.
        $customer = $wants ? (int) Caller::customer()['id'] : null;
        $now = $child ? gmdate('Y-m-d 00:00:00') : Db::now();
        $new = Usage::ignore('feedback', [[
            'public_id' => $id, 'customer_id' => $customer, 'kind' => $kind, 'rating' => $rating, 'category' => $category, 'game_id' => $game,
            'words' => $child ? '' : $words, 'lang' => Caller::$lang, 'child' => (int) $child, 'device_kind' => Caller::$device,
            'app_version' => $child ? '' : Caller::$version, 'details' => $child ? '{}' : (string) json_encode((object) $details),
            'created_at' => $now, 'updated_at' => $now,
        ]]);
        return ['twice' => $new === 0];
    }

    // What somebody signed in asked, and what we answered. Nobody else's is there.

    /** @return array<string,mixed> */
    private static function mine(): array
    {
        $rows = Db::rows('SELECT * FROM feedback WHERE customer_id = ? ORDER BY updated_at DESC, id DESC LIMIT 50', [Caller::customer()['id']]);
        return ['items' => array_map(self::view(...), $rows), 'unread' => count(array_filter(array_column($rows, 'unread')))];
    }

    /** @return array<string,mixed> */
    private static function own(string $id): array
    {
        return Db::row('SELECT * FROM feedback WHERE public_id = ? AND customer_id = ?', [$id, Caller::customer()['id']]) ?? throw new Refused(404, 'not_found');
    }

    /** As the customer sees it: three states are enough, and nothing of the team's own notes. @param array<string,mixed> $r @return array<string,mixed> */
    private static function view(array $r): array
    {
        return [
            'id' => $r['public_id'], 'kind' => $r['kind'], 'category' => $r['category'], 'game' => $r['game_id'] === '' ? null : $r['game_id'],
            'rating' => $r['rating'] === null ? null : (int) $r['rating'], 'words' => $r['words'],
            'state' => match ($r['state']) {
                'new' => 'sent',
                'resolved' => 'solved',
                'closed' => 'closed',
                default => 'working',
            },
            'unread' => (bool) $r['unread'], 'at' => Id::time($r['created_at']), 'changedAt' => Id::time($r['updated_at']),
        ];
    }

    /** @param array<string,mixed> $r @return array<string,mixed> */
    private static function whole(array $r): array
    {
        $words = Db::rows("SELECT by_whom, words, created_at FROM feedback_words WHERE feedback_id = ? AND by_whom IN ('team', 'customer') ORDER BY id", [$r['id']]);
        return ['item' => self::view($r) + ['answers' => array_map(
            static fn(array $w): array => ['by' => $w['by_whom'], 'words' => $w['words'], 'at' => Id::time($w['created_at'])],
            $words,
        )]];
    }

    /** @return array<string,mixed> */
    private static function one(string $id): array
    {
        $r = self::own($id);
        if ($r['unread']) {
            Db::update('feedback', (int) $r['id'], ['unread' => 0]);
        }
        return self::whole($r);
    }

    /** @return array<string,mixed> */
    private static function reply(string $id): array
    {
        $rules = self::rules()['limits'];
        $in = Caller::body($rules['bytes']);
        $r = self::own($id);
        $words = Text::lines($in['words'] ?? '');
        if ($words === '' || mb_strlen($words) > $rules['words']) {
            throw new Refused(422, 'invalid', ['words' => $words === '' ? 'required' : 'too_long']);
        }
        Limit::hit('feedback-reply', (string) $r['customer_id'], $rules['replies'], DAY);
        Db::together(static function () use ($r, $words): void {
            self::say((int) $r['id'], 'customer', $words, null);
            // Somebody who writes again is not done with it.
            Db::update('feedback', (int) $r['id'], ['unread' => 0, 'updated_at' => Db::now()] + (in_array($r['state'], self::DONE, true) ? ['state' => 'new'] : []));
        });
        return self::whole(self::own($id));
    }

    /** @return array<string,mixed> */
    private static function close(string $id): array
    {
        Caller::body();
        $r = self::own($id);
        Db::update('feedback', (int) $r['id'], ['state' => 'closed', 'unread' => 0, 'updated_at' => Db::now()]);
        return self::whole(self::own($id));
    }

    private static function say(int $id, string $by, string $words, ?int $user): void
    {
        Db::insert('feedback_words', ['feedback_id' => $id, 'by_whom' => $by, 'user_id' => $user, 'words' => $words, 'created_at' => Db::now()]);
    }

    // The team's side (Desk\Feedback, AdminApi).

    /** @return array<string,mixed> */
    public static function find(mixed $id): array
    {
        return Db::row(
            'SELECT f.*, u.name AS owner, c.public_id AS customer, c.status AS customer_status FROM feedback f
             LEFT JOIN users u ON u.id = f.owner_id LEFT JOIN customers c ON c.id = f.customer_id WHERE f.id = ?',
            [is_scalar($id) ? (int) $id : 0],
        ) ?? throw new Refused(404, 'There is no such message.');
    }

    /** @return list<array<string,mixed>> all of it, the team's notes too */
    public static function words(int $id): array
    {
        return Db::rows('SELECT w.*, u.name FROM feedback_words w LEFT JOIN users u ON u.id = w.user_id WHERE w.feedback_id = ? ORDER BY w.id', [$id]);
    }

    /** @param array<string,mixed> $q @return array{0:string,1:list<mixed>} */
    public static function filter(array $q): array
    {
        $line = static fn(string $k): string => is_string($q[$k] ?? null) ? Text::line($q[$k]) : '';
        [$where, $values] = [['1 = 1'], []];
        $state = $line('state');
        if ($state === 'open') {
            $where[] = "f.state NOT IN ('resolved', 'closed')";
        } elseif (isset(self::STATES[$state])) {
            [$where[], $values[]] = ['f.state = ?', $state];
        }
        foreach (['kind' => self::KINDS, 'category' => self::CATEGORIES] as $k => $of) {
            if (isset($of[$line($k)])) {
                [$where[], $values[]] = ["f.$k = ?", $line($k)];
            }
        }
        foreach (['game' => 'game_id', 'device' => 'device_kind', 'version' => 'app_version'] as $k => $column) {
            if ($line($k) !== '') {
                [$where[], $values[]] = ["f.$column = ?", $line($k)];
            }
        }
        if (preg_match('/^[1-5]$/D', $line('rating'))) {
            [$where[], $values[]] = ['f.rating = ?', (int) $line('rating')];
        }
        if (preg_match('/^\d{1,9}$/D', $line('owner'))) {
            [$where[], $values[]] = ['f.owner_id = ?', (int) $line('owner')];
        }
        if ($line('answer') === '1') {
            $where[] = 'f.customer_id IS NOT NULL';
        }
        if (($text = mb_substr($line('text'), 0, 80)) !== '') {
            [$where[], $values[]] = ['f.words LIKE ?', '%' . addcslashes($text, '\\%_') . '%'];
        }
        return [implode(' AND ', $where), $values];
    }

    /** @param array<string,mixed> $q @return array{list:list<array<string,mixed>>,total:int} */
    public static function page(array $q, int $n, int $size): array
    {
        [$where, $values] = self::filter($q);
        return [
            'total' => (int) Db::value("SELECT COUNT(*) FROM feedback f WHERE $where", $values),
            'list' => Db::rows(
                "SELECT f.*, u.name AS owner FROM feedback f LEFT JOIN users u ON u.id = f.owner_id WHERE $where ORDER BY f.id DESC LIMIT " . $size . ' OFFSET ' . $size * ($n - 1),
                $values,
            ),
        ];
    }

    /** People who may work on it. @return array<int,string> */
    public static function team(): array
    {
        $all = Db::rows('SELECT id, name, role FROM users WHERE active = 1 ORDER BY name');
        return array_column(array_filter($all, static fn(array $u): bool => Auth::may($u, 'feedback')), 'name', 'id');
    }

    /**
     * Where the work stands, whose it is, and the place where it is tracked.
     * @param array<string,mixed> $in state, owner, issue @param array<string,mixed> $user
     */
    public static function work(int $id, array $in, array $user): void
    {
        $r = self::find($id);
        $state = is_string($in['state'] ?? null) ? $in['state'] : '';
        $owner = is_scalar($in['owner'] ?? null) ? (int) $in['owner'] : 0;
        $issue = Text::line($in['issue'] ?? '');
        isset(self::STATES[$state]) || throw new Refused(422, 'Choose a state.');
        // Who is there already may stay, also when their role has changed since.
        $owner === 0 || $owner === (int) $r['owner_id'] || isset(self::team()[$owner]) || throw new Refused(422, 'This person cannot work on messages.');
        if ($issue !== '' && (mb_strlen($issue) > 300 || !preg_match('#^https://[^\s/"<>]+(/[^\s"<>]*)?$#D', $issue))) {
            throw new Refused(422, 'The link to the issue has to start with https://');
        }
        if ($owner !== 0 && $owner !== (int) $r['owner_id'] && in_array($state, ['new', 'reviewed'], true)) {
            $state = 'assigned';
        }
        $set = ['state' => $state, 'owner_id' => $owner ?: null, 'issue' => $issue];
        $changes = array_keys(array_filter($set, static fn(mixed $v, string $k): bool => (string) $v !== (string) $r[$k], ARRAY_FILTER_USE_BOTH));
        if ($changes === []) {
            return;
        }
        $solved = $state === 'resolved' && $r['state'] !== 'resolved' && $r['customer_id'] !== null;
        Db::update('feedback', $id, $set + ['updated_at' => Db::now()] + ($solved ? ['unread' => 1] : []));
        Audit::add($user, 'feedback changed', "Message $id", implode(', ', $changes) . ($state !== $r['state'] ? ": {$r['state']} to $state" : ''));
        if ($solved) {
            Letters::feedback((int) $r['customer_id']);
        }
    }

    /** An answer that the customer reads, or a note that stays with the team. @param array<string,mixed> $user */
    public static function write(int $id, string $words, bool $note, array $user): void
    {
        $r = self::find($id);
        $words = Text::lines($words);
        $words !== '' || throw new Refused(422, $note ? 'Write the note.' : 'Write the answer.');
        mb_strlen($words) <= 2000 || throw new Refused(422, 'That is too long. Use at most 2000 letters.');
        if (!$note && $r['customer_id'] === null) {
            throw new Refused(422, 'Nobody asked for an answer here, so there is nobody to send it to.');
        }
        Db::together(static function () use ($id, $words, $note, $user, $r): void {
            self::say($id, $note ? 'note' : 'team', $words, (int) $user['id']);
            Db::update('feedback', $id, ['updated_at' => Db::now()] + ($note ? [] : ['unread' => 1] + ($r['state'] === 'new' ? ['state' => 'reviewed'] : [])));
        });
        Audit::add($user, $note ? 'feedback note' : 'feedback answered', "Message $id");
        // One mail until they have looked, however often we write.
        if (!$note && !$r['unread']) {
            Letters::feedback((int) $r['customer_id']);
        }
    }

    // What all of it says together. Averages only from so many ratings on: three say nothing.
    public const LEAST = 5;
    /** As often as this in one game and one category it is no accident. */
    private const OFTEN = 3;

    /** @return array<string,mixed> */
    public static function sums(string $from, string $to): array
    {
        $time = [Leads::utc($from), Leads::utc($to, 1)];
        $all = Db::row(
            "SELECT COUNT(*) AS n, COUNT(rating) AS rated, AVG(rating) AS average, COALESCE(SUM(rating <= 2), 0) AS low FROM feedback WHERE created_at >= ? AND created_at < ?",
            $time,
        );
        $by = static fn(string $column): array => array_map(static fn(array $r): array => [
            'part' => (string) $r['part'], 'n' => (int) $r['n'], 'rated' => (int) $r['rated'], 'low' => (int) $r['low'],
            'average' => (int) $r['rated'] >= self::LEAST ? round((float) $r['average'], 1) : null,
        ], Db::rows(
            "SELECT $column AS part, COUNT(*) AS n, COUNT(rating) AS rated, AVG(rating) AS average, COALESCE(SUM(rating <= 2), 0) AS low
             FROM feedback WHERE created_at >= ? AND created_at < ? GROUP BY $column ORDER BY n DESC, part LIMIT 30",
            $time,
        ));
        $stars = array_column(Db::rows('SELECT rating, COUNT(*) AS n FROM feedback WHERE rating IS NOT NULL AND created_at >= ? AND created_at < ? GROUP BY rating', $time), 'n', 'rating');
        return [
            'n' => (int) $all['n'], 'rated' => (int) $all['rated'], 'low' => (int) $all['low'],
            'average' => (int) $all['rated'] === 0 ? null : round((float) $all['average'], 1),
            'open' => (int) Db::value("SELECT COUNT(*) FROM feedback WHERE state NOT IN ('resolved', 'closed')"),
            'stars' => array_map(static fn(int $s): int => (int) ($stars[$s] ?? 0), [1 => 1, 2, 3, 4, 5]),
            'games' => $by('game_id'), 'versions' => $by('app_version'), 'devices' => $by('device_kind'), 'categories' => $by('category'),
            'often' => array_map(static fn(array $r): array => ['n' => (int) $r['n']] + $r, Db::rows(
                "SELECT game_id AS game, category, COUNT(*) AS n FROM feedback
                 WHERE created_at >= ? AND created_at < ? AND (kind = 'problem' OR rating <= 2) GROUP BY game_id, category HAVING COUNT(*) >= ? ORDER BY n DESC LIMIT 10",
                [...$time, self::OFTEN],
            )),
        ];
    }

    /** What is old goes, with all that was written to it. */
    public static function tidy(): int
    {
        return Db::run('DELETE FROM feedback WHERE updated_at < ?', [gmdate('Y-m-d H:i:s', strtotime('-' . self::KEEP_MONTHS . ' months'))])->rowCount();
    }

    /** For the customer's own copy of their data. @return list<array<string,mixed>> */
    public static function ofCustomer(int $customer): array
    {
        return array_map(static fn(array $r): array => self::whole($r)['item'] + ['details' => json_decode($r['details'], true)], Db::rows('SELECT * FROM feedback WHERE customer_id = ? ORDER BY id', [$customer]));
    }
}
