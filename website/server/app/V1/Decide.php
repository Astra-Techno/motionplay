<?php
declare(strict_types=1);

namespace Site\V1;

use Site\Contract;

/**
 * The one place that decides whether somebody may play a game or use a feature. Nothing is read here:
 * everything it needs comes in as `facts`, so the same facts always give the same answer, and the app's
 * own copy (TypeScript) can be held to it with the shared cases in website/contracts/access-cases.json.
 *
 * Facts (times as 2027-01-01T10:00:00Z, which can be compared as texts; null: none):
 *   settings  the ten remote settings
 *   games     id => {enabled, access, early, promoUntil, minVersion, devices, status}
 *   app       {version, device}; version null: a test build, new enough for everything
 *   who       {signedIn, status, deviceRevoked}
 *   plan      {allGames, games: [id], features: {name: ...}}
 *   grants    [{type, resource, kind, startsAt, endsAt, revokedAt}]
 *   licence   {status: valid|expired|none, endsAt}
 *   now
 */
final class Decide
{
    /** The feature that means: earning money with the games. */
    public const COMMERCIAL = 'commercial_use';
    /** Grants that open something like a plan would. `early_access` only lets somebody into an early game. */
    private const OPENING = ['promotional', 'complimentary', 'founding', 'purchase'];

    /** @param array<string,mixed> $facts @return array{allowed:bool,code:string,detail:string,until?:string} */
    public static function game(array $facts, string $game): array
    {
        $set = $facts['settings'];
        $g = $facts['games'][$game] ?? null;
        // 1. Is the app new enough?
        if (self::older($facts['app']['version'], $set['minimum_app_version'])) {
            return self::say('app_too_old');
        }
        if ($g !== null && self::older($facts['app']['version'], $g['minVersion'])) {
            return self::say('game_needs_update');
        }
        // 2. An account or a device that was shut out.
        if ($no = self::shutOut($facts)) {
            return $no;
        }
        // 3. Is the game there? No plan and no grant opens one that is switched off.
        if ($g === null) {
            return self::say('unknown_game');
        }
        if (!$g['enabled'] || $g['status'] === 'retired') {
            return self::say('switched_off');
        }
        if ($g['early'] && self::given($facts, 'game', $game, ['early_access']) === false) {
            return self::say('early_access');
        }
        // 4. Does it run here?
        if ($g['devices'] !== [] && !in_array($facts['app']['device'], $g['devices'], true)) {
            return self::say('wrong_device');
        }
        // 5. May a guest play?
        $guest = !$facts['who']['signedIn'];
        if ($guest && self::signInNeeded($set)) {
            return self::say('sign_in');
        }
        // 6. Without subscriptions every game is free, whatever its mark says.
        if (!$set['subscription_enabled'] || $set['all_games_free']) {
            return self::say('free_for_all');
        }
        // 7. Who has what.
        if ($g['access'] === 'free') {
            return self::say('free_game');
        }
        $until = self::given($facts, 'game', $game, self::OPENING);
        if ($until !== false) {
            return self::say('granted', $until);
        }
        if ($g['promoUntil'] !== null && $g['promoUntil'] > $facts['now']) {
            return self::say('promotion', $g['promoUntil']);
        }
        if ($facts['plan']['allGames'] || in_array($game, $facts['plan']['games'], true)) {
            return self::say('in_plan');
        }
        return match (self::licence($facts)) {
            'valid' => self::say('licensed', $facts['licence']['endsAt']),
            'expired' => self::say('licence_over'),
            default => self::say($guest ? 'premium_sign_in' : 'needs_plan'),
        };
    }

    /** @param array<string,mixed> $facts @return array{allowed:bool,code:string,detail:string,until?:string} */
    public static function feature(array $facts, string $feature): array
    {
        $set = $facts['settings'];
        if (self::older($facts['app']['version'], $set['minimum_app_version'])) {
            return self::say('app_too_old');
        }
        if ($no = self::shutOut($facts)) {
            return $no;
        }
        $until = self::given($facts, 'feature', $feature, self::OPENING);
        if ($feature === self::COMMERCIAL) {
            // Not asking for a licence is not giving one. A plan gives none either.
            if (!$set['commercial_license_required']) {
                return self::say('not_enforced');
            }
            $licence = self::licence($facts);
            return match (true) {
                $licence === 'valid' => self::say('licensed', $facts['licence']['endsAt']),
                $until !== false => self::say('granted', $until),
                $licence === 'expired' => self::say('licence_over'),
                default => self::say('needs_licence'),
            };
        }
        $guest = !$facts['who']['signedIn'];
        return match (true) {
            $guest && self::signInNeeded($set) => self::say('sign_in'),
            !$set['subscription_enabled'] => self::say('free_for_all'),
            $until !== false => self::say('granted', $until),
            isset($facts['plan']['features'][$feature]) => self::say('in_plan'),
            default => self::say($guest ? 'premium_sign_in' : 'needs_plan'),
        };
    }

    /** Is this version older than that one? 1.10 is newer than 1.9, and 1.4 is the same as 1.4.0. */
    public static function older(?string $version, ?string $least): bool
    {
        if ($version === null || $least === null) {
            return false;
        }
        [$a, $b] = [array_map('intval', explode('.', $version)), array_map('intval', explode('.', $least))];
        for ($i = 0; $i < max(count($a), count($b)); $i++) {
            if (($a[$i] ?? 0) !== ($b[$i] ?? 0)) {
                return ($a[$i] ?? 0) < ($b[$i] ?? 0);
            }
        }
        return false;
    }

    /** @param array<string,mixed> $set */
    private static function signInNeeded(array $set): bool
    {
        return $set['login_required'] || !$set['guest_play_enabled'];
    }

    /** @param array<string,mixed> $facts @return array{allowed:bool,code:string,detail:string}|null */
    private static function shutOut(array $facts): ?array
    {
        $who = $facts['who'];
        return match (true) {
            $who['signedIn'] && $who['status'] !== 'active' => self::say('account_suspended'),
            (bool) $who['deviceRevoked'] => self::say('device_revoked'),
            default => null,
        };
    }

    /**
     * Until when somebody was given this: false for not at all, null for without an end.
     * @param array<string,mixed> $facts
     * @param list<string> $kinds
     */
    private static function given(array $facts, string $type, string $resource, array $kinds): string|null|false
    {
        $until = false;
        foreach ($facts['grants'] as $g) {
            $fits = $g['type'] === $type ? $g['resource'] === $resource : $type === 'game' && $g['type'] === 'all_games';
            if (!$fits || !in_array($g['kind'], $kinds, true) || $g['revokedAt'] !== null || $g['startsAt'] > $facts['now']) {
                continue;
            }
            if ($g['endsAt'] === null) {
                return null;
            }
            if ($g['endsAt'] > $facts['now'] && ($until === false || $g['endsAt'] > $until)) {
                $until = $g['endsAt'];
            }
        }
        return $until;
    }

    /** @param array<string,mixed> $facts */
    private static function licence(array $facts): string
    {
        $l = $facts['licence'];
        return $l['status'] === 'valid' && $l['endsAt'] !== null && $l['endsAt'] <= $facts['now'] ? 'expired' : $l['status'];
    }

    /** @return array{allowed:bool,code:string,detail:string,until?:string} */
    private static function say(string $detail, ?string $until = null): array
    {
        $code = Contract::file('access')['details'][$detail]['code'];
        return ['allowed' => $code === 'allowed', 'code' => $code, 'detail' => $detail] + ($until === null ? [] : ['until' => $until]);
    }

    /** With the words for people. @param array<string,mixed> $decision @return array<string,mixed> */
    public static function inWords(array $decision, string $lang): array
    {
        $words = Contract::file('access')['details'][$decision['detail']];
        return array_slice($decision, 0, 3) + ['text' => $words[$lang === 'ta' ? 'ta' : 'en']] + $decision;
    }
}
