<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Db, Limit, Nickname, Refused};

use const Site\{HOUR};

/**
 * The players of one account: a family's, a class's, a studio's. A player is a name, a picture from our
 * own list and how they like to play; no e-mail, no date of birth, and nobody signs in as one.
 *
 * Every look-up says whose account it is, so somebody else's player is simply not there.
 */
final class Players
{
    public const AVATARS = ['fox', 'tiger', 'elephant', 'peacock', 'robot', 'rocket', 'star', 'kite', 'lotus', 'owl', 'turtle', 'dragon'];
    public const AGES = ['under8', '8to12', '13to17', 'adult'];
    /** Nothing of these goes into the figures with an account behind it. */
    public const CHILDREN = ['under8', '8to12', '13to17'];
    public const DIFFICULTIES = ['easy', 'normal', 'hard'];
    private const LANGS = ['en', 'ta'];
    private const ACCESS = ['seated', 'lessFlash', 'lessMotion', 'bigText'];
    private const LONGEST = 20;
    /** However generous a plan is. */
    private const MOST = 50;

    /** @return list<array{0:string,1:string,2:callable}> */
    public static function routes(): array
    {
        return [
            ['GET', 'profiles', self::list(...)],
            ['POST', 'profiles', self::add(...)],
            ['PATCH', 'profiles/{id}', self::change(...)],
            ['DELETE', 'profiles/{id}', self::remove(...)],
        ];
    }

    /** @return array<string,mixed> */
    private static function list(): array
    {
        $customer = Caller::customer();
        return [
            'items' => array_map(self::shown(...), Db::rows('SELECT * FROM players WHERE customer_id = ? ORDER BY id', [$customer['id']])),
            'most' => self::most($customer),
            'avatars' => self::AVATARS,
        ];
    }

    /** @return array<string,mixed> */
    private static function add(): array
    {
        $in = Caller::body();
        $customer = Caller::customer();
        Limit::hit('players', (string) $customer['id'], 200, HOUR);
        $row = self::read($in, true);
        $id = $in['id'] ?? Id::make();
        if (!Id::is($id)) {
            throw new Refused(422, 'invalid', ['id' => 'invalid']);
        }
        $player = Db::together(static function () use ($customer, $id, $row): array {
            // One at a time for each account, so that two devices at once do not go over the limit.
            Db::row('SELECT id FROM customers WHERE id = ? FOR UPDATE', [$customer['id']]);
            $there = self::find($customer, $id);
            if ($there !== null) {
                // The answer to the first try got lost.
                return $there;
            }
            $most = self::most($customer);
            $now = (int) Db::value('SELECT COUNT(*) FROM players WHERE customer_id = ?', [$customer['id']]);
            if ($now >= ($most ?: self::MOST)) {
                throw new Problem(409, 'too_many_players', ['most' => $most ?: self::MOST]);
            }
            Db::insert('players', $row + [
                'public_id' => $id, 'customer_id' => $customer['id'], 'access' => self::access([]),
                'created_at' => Db::now(), 'updated_at' => Db::now(),
            ]);
            return self::find($customer, $id);
        });
        Router::$status = 201;
        return ['player' => self::shown($player)];
    }

    /** @return array<string,mixed> */
    private static function change(string $id): array
    {
        $in = Caller::body();
        $customer = Caller::customer();
        $player = self::need($customer, $id);
        $row = self::read($in, false, json_decode($player['access'], true) ?: []);
        if ($row !== []) {
            Db::update('players', (int) $player['id'], $row + ['updated_at' => Db::now()]);
        }
        return ['player' => self::shown(self::need($customer, $id))];
    }

    /** @return array<string,mixed> */
    private static function remove(string $id): array
    {
        Caller::body();
        $customer = Caller::customer();
        // The tables take the progress along, and take the name off the rounds.
        Db::run('DELETE FROM players WHERE id = ?', [self::need($customer, $id)['id']]);
        return ['deleted' => true];
    }

    /** @param array<string,mixed> $customer @return array<string,mixed>|null */
    private static function find(array $customer, mixed $id): ?array
    {
        return Id::is($id) ? Db::row('SELECT * FROM players WHERE customer_id = ? AND public_id = ?', [$customer['id'], $id]) : null;
    }

    /** This customer's own player. @param array<string,mixed> $customer @return array<string,mixed> */
    public static function need(array $customer, mixed $id): array
    {
        return self::find($customer, $id) ?? throw new Refused(404, 'not_found');
    }

    /** What the plan allows; 0: no limit. @param array<string,mixed> $customer */
    private static function most(array $customer): int
    {
        return class_exists(Plans::class) ? min(self::MOST, max(0, (int) Plans::limit((int) $customer['id'], 'players'))) : 0;
    }

    /**
     * What was sent, as the table wants it.
     * @param array<string,mixed> $in
     * @param array<string,mixed> $access what it was
     * @return array<string,mixed>
     */
    private static function read(array $in, bool $new, array $access = []): array
    {
        $out = $wrong = [];
        if ($new || array_key_exists('name', $in)) {
            $name = Nickname::plain($in['name'] ?? null, self::LONGEST);
            if ($name === null) {
                $raw = is_string($in['name'] ?? null) ? trim($in['name']) : '';
                $wrong['name'] = $raw === '' ? 'required' : (mb_strlen($raw) > self::LONGEST ? 'too_long' : 'invalid');
            }
            $out['name'] = $name;
        }
        if ($new || array_key_exists('avatar', $in)) {
            $out['avatar'] = $in['avatar'] ?? null;
            if (!in_array($out['avatar'], self::AVATARS, true)) {
                $wrong['avatar'] = isset($in['avatar']) ? 'invalid' : 'required';
            }
        }
        foreach (['ageGroup' => ['age_group', self::AGES], 'lang' => ['lang', self::LANGS], 'difficulty' => ['difficulty', self::DIFFICULTIES]] as $k => [$column, $list]) {
            if (array_key_exists($k, $in)) {
                // null: not told.
                $out[$column] = $in[$k] ?? '';
                if ($in[$k] !== null && !in_array($in[$k], $list, true)) {
                    $wrong[$k] = 'invalid';
                }
            }
        }
        if (array_key_exists('access', $in)) {
            $sent = $in['access'];
            if (!is_array($sent) || array_diff_key($sent, array_flip(self::ACCESS)) !== [] || array_filter($sent, static fn($v) => !is_bool($v)) !== []) {
                $wrong['access'] = 'invalid';
            } else {
                $out['access'] = self::access($sent + $access);
            }
        }
        return $wrong === [] ? $out : throw new Refused(422, 'invalid', $wrong);
    }

    /** @param array<string,mixed> $is */
    private static function access(array $is): string
    {
        return (string) json_encode(array_map(static fn(string $k): bool => ($is[$k] ?? false) === true, array_combine(self::ACCESS, self::ACCESS)));
    }

    /** As the contract has it. @param array<string,mixed> $r @return array<string,mixed> */
    public static function shown(array $r): array
    {
        return [
            'id' => $r['public_id'], 'name' => $r['name'], 'avatar' => $r['avatar'],
            'ageGroup' => $r['age_group'] ?: null, 'lang' => $r['lang'] ?: null, 'difficulty' => $r['difficulty'] ?: null,
            'access' => json_decode(self::access(json_decode($r['access'], true) ?: []), true),
            'createdAt' => Id::time($r['created_at']),
        ];
    }
}
