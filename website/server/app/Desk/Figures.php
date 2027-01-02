<?php
declare(strict_types=1);

namespace Site\Desk;

use Site\{Refused, V1};

/** The page with the figures. What each one means and how it is counted: app/V1/Figures.php. */
final class Figures
{
    public const PAGES = ['figures' => 'figures'];
    public const ACTIONS = [];
    public const SAID = [];
    public const MENU = [['figures', 'Figures', 'chart', 'figures']];
    public const UNDER = [];

    /** @param array<string,mixed> $q @param array<string,mixed> $user @return array<string,mixed> */
    public static function data(string $p, array $q, array $user): array
    {
        $time = V1\Figures::time($q);
        return ['time' => $time, 'on' => V1\Usage::on(), 'f' => V1\Figures::all($time['from'], $time['to'])];
    }

    /** @param array<string,mixed> $user @param array<string,mixed> $in @param array<string,mixed> $q */
    public static function run(string $do, array $user, array $in, array $q): void
    {
        throw new Refused(404, 'There is no such action.');
    }

    /** A number in a tile, or that there is none yet. */
    public static function tile(string $name, ?string $number, string $under = ''): string
    {
        $words = V1\Figures::WHAT[$name][0];
        return "<div><dt>$words</dt><dd" . ($number === null ? ' class="none">no data yet' : ">$number") . '</dd>'
            . ($under === '' ? '' : "<dd class=\"small\">$under</dd>") . '</div>';
    }

    public static function number(?int $n): ?string
    {
        return $n === null ? null : number_format($n);
    }

    /** A share of something, never without saying of how many. */
    public static function share(int $part, int $of): string
    {
        return $of === 0 ? '' : round(100 * $part / $of) . '%';
    }

    public static function length(?float $seconds): ?string
    {
        if ($seconds === null) {
            return null;
        }
        $s = (int) round($seconds);
        return $s < 60 ? "$s s" : intdiv($s, 60) . ' min' . ($s % 60 ? ' ' . $s % 60 . ' s' : '');
    }

    /** Many hours are easier to read than many minutes. */
    public static function long(int $seconds): string
    {
        return $seconds < 7200 ? (string) self::length($seconds) : number_format($seconds / 3600, 1) . ' h';
    }

    /** @param list<string> $names */
    public static function what(array $names): string
    {
        $out = '<details class="what"><summary>What is counted</summary><dl>';
        foreach ($names as $name) {
            [$title, $words] = V1\Figures::WHAT[$name];
            $out .= "<div><dt>$title</dt><dd>$words</dd></div>";
        }
        return "$out</dl></details>";
    }
}
