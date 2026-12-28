<?php
declare(strict_types=1);

namespace Site;

/**
 * The stars of the weekly challenge, exactly as the page makes them (website/src/lib/week.ts), so
 * that the points are counted here and not believed. tests/run.php compares both.
 */
final class Stars
{
    public const ROUND = 30000;
    private const FIRST_MONDAY = 1798416000; // 28 December 2026, UTC
    private const WEEK = 7 * DAY;
    private const TWISTS = ['classic', 'chilli', 'hands'];
    private const WORTH = ['star' => 1, 'gold' => 3, 'chilli' => -2];

    public static function week(?int $now = null): int
    {
        return max(0, intdiv(($now ?? time()) - self::FIRST_MONDAY, self::WEEK));
    }

    /** Seconds since this week began. */
    public static function into(?int $now = null): int
    {
        return (($now ?? time()) - self::FIRST_MONDAY) % self::WEEK;
    }

    /** The same small generator (mulberry32), in whole numbers of 32 bits. */
    private static function seeded(int $seed): \Closure
    {
        $a = $seed & 0xffffffff;
        $times = static function (int $x, int $y): int {
            // 32 x 32 bits do not fit into 63: in two halves.
            return ((($x >> 16) * $y & 0xffff) * 65536 + ($x & 0xffff) * $y) & 0xffffffff;
        };
        return static function () use (&$a, $times): float {
            $a = ($a + 0x6d2b79f5) & 0xffffffff;
            $t = $times($a ^ ($a >> 15), $a | 1);
            $t ^= ($t + $times($t ^ ($t >> 7), $t | 61)) & 0xffffffff;
            return (($t ^ ($t >> 14)) & 0xffffffff) / 4294967296;
        };
    }

    /** @return list<array{id:int,x:float,y:float,from:float,until:float,kind:string,hand:?string}> */
    public static function of(int $week): array
    {
        $random = self::seeded(7919 * ($week + 1));
        $twist = self::TWISTS[$week % 3];
        $out = [];
        $at = 400.0;
        $last = [0.0, 0.6];
        for ($id = 0; $at < self::ROUND - 900; $id++) {
            do {
                $angle = M_PI * ($random() * 1.1 - 0.05);
                $far = 0.68 + 0.32 * $random();
                $x = cos($angle) * $far;
                $y = sin($angle) * 0.92 * $far;
            } while (hypot($x - $last[0], $y - $last[1]) < 0.4);
            $last = [$x, $y];
            $roll = $random();
            $kind = $twist === 'chilli' && $roll < 0.28 ? 'chilli' : ($roll > 0.9 ? 'gold' : 'star');
            $speed = $at / self::ROUND;
            $out[] = [
                'id' => $id, 'x' => $x, 'y' => $y, 'from' => $at,
                'until' => $at + ($kind === 'gold' ? 1300 : 2100) - 500 * $speed,
                'kind' => $kind,
                'hand' => $twist === 'hands' ? (($x < 0) === ($random() < 0.85) ? 'left' : 'right') : null,
            ];
            $at += 900 - 380 * $speed;
        }
        return $out;
    }

    /** Points of a round from what was caught and when. What cannot be true does not count. */
    public static function count(int $week, mixed $caught): int
    {
        if (!is_array($caught) || !array_is_list($caught) || count($caught) > 200) {
            throw new Refused(422, 'invalid', ['caught' => 'invalid']);
        }
        $stars = self::of($week);
        $points = 0;
        $before = 0.0;
        $seen = [];
        foreach ($caught as $one) {
            if (!is_array($one) || count($one) !== 2 || !is_int($one[0] ?? null)
                || !(is_int($one[1] ?? null) || is_float($one[1] ?? null))) {
                throw new Refused(422, 'invalid', ['caught' => 'invalid']);
            }
            [$id, $ms] = $one;
            $star = $stars[$id] ?? null;
            if ($star === null || isset($seen[$id]) || $ms < $before
                || $ms < $star['from'] - 150 || $ms > $star['until'] + 150) {
                continue;
            }
            $seen[$id] = true;
            $before = $ms;
            $points = max(0, $points + self::WORTH[$star['kind']]);
        }
        return $points;
    }
}
