<?php
declare(strict_types=1);

namespace Site\Desk;

use Site\View;

/**
 * Drawings of numbers, made on the server. The dashboard's content policy allows no inline style and no
 * script, so sizes are attributes and colours are classes in admin.css. Words stand beside the drawing and
 * not in it: it is stretched to the width of the page, and words would be stretched along. Under each one
 * the same numbers stand as a table.
 */
final class Chart
{
    /**
     * One or two lines over days.
     * @param list<array{0:string,1:array<string,int>}> $lines words, day => number; the same days in each
     */
    public static function lines(string $what, array $lines): string
    {
        $days = array_keys($lines[0][1]);
        $n = count($days);
        if ($n < 2) {
            return self::table($lines);
        }
        $top = self::top(max(1, ...array_map(static fn(array $l): int => max($l[1]), $lines)));
        $step = 1000 / $n;
        $x = static fn(int $i): float => round(($i + 0.5) * $step, 1);
        $y = static fn(int $v): float => round(100 - 100 * $v / $top, 1);
        $draw = '<path class="grid-line" d="M0 0H1000M0 50H1000M0 100H1000"/>';
        foreach ($lines as $i => [, $of]) {
            $class = 's' . ($i + 1);
            $points = array_map(static fn(int $k, int $v): string => $x($k) . ' ' . $y($v), array_keys($days), array_values($of));
            if (count($lines) === 1) {
                $draw .= "<path class=\"wash $class\" d=\"M{$x(0)} 100L" . implode('L', $points) . "L{$x($n - 1)} 100z\"/>";
            }
            $draw .= "<path class=\"stroke $class\" d=\"M" . implode('L', $points) . '"/>';
            // A dot is a line of no length with round ends: a circle would be pulled into an egg.
            // Close together they would hide the line: then only the last day has one.
            $dots = $n <= 14 ? $points : [end($points)];
            $draw .= "<path class=\"ring\" d=\"M" . implode('h0M', $dots) . "h0\"/><path class=\"dot $class\" d=\"M" . implode('h0M', $dots) . 'h0"/>';
        }
        foreach ($days as $k => $day) {
            $said = View::day($day) . implode('', array_map(static fn(array $l): string => "\n$l[0]: " . number_format($l[1][$day]), $lines));
            $draw .= '<g class="day"><path d="M' . $x($k) . ' 0V100"/><rect x="' . round($k * $step, 1) . '" width="' . round($step, 1) . '" height="100"/><title>' . View::h($said) . '</title></g>';
        }
        $ends = array_unique([0, intdiv($n - 1, 2), $n - 1]);
        $key = count($lines) < 2 ? '' : self::key(array_column($lines, 0));
        return "<div class=\"chart\">$key<div class=\"plot\"><ol class=\"scale\" aria-hidden=\"true\">"
            . implode('', array_map(static fn(float|int $v): string => '<li>' . self::short($v) . '</li>', [$top, $top / 2, 0])) . '</ol>'
            . '<svg viewBox="0 0 1000 100" preserveAspectRatio="none" role="img" aria-label="' . View::h("$what, " . View::day($days[0]) . ' to ' . View::day($days[$n - 1]) . '. The numbers are in the table below.') . "\">$draw</svg>"
            . '<p class="ends" aria-hidden="true">' . implode('', array_map(static fn(int $k): string => '<span>' . date('j M', strtotime($days[$k])) . '</span>', $ends)) . '</p></div>'
            . '<details><summary>As a table</summary>' . self::table($lines) . '</details></div>';
    }

    /** @param list<array{0:string,1:array<string,int>}> $lines */
    private static function table(array $lines): string
    {
        $out = '<div class="scroll"><table class="plain-table"><thead><tr><th>Day</th>' . implode('', array_map(static fn(array $l): string => '<th class="n">' . View::h($l[0]) . '</th>', $lines)) . '</tr></thead><tbody>';
        foreach (array_reverse(array_keys($lines[0][1])) as $day) {
            $out .= '<tr><th scope="row">' . View::day($day) . '</th>' . implode('', array_map(static fn(array $l): string => '<td class="n">' . number_format($l[1][$day]) . '</td>', $lines)) . '</tr>';
        }
        return "$out</tbody></table></div>";
    }

    /**
     * Two bars for each row, one under the other. A table itself, with every number in it.
     * @param array{0:string,1:string} $names
     * @param list<array{0:string,1:int,2:int}> $rows
     */
    public static function pairs(array $names, array $rows): string
    {
        $most = max(1, ...array_column($rows, 1), ...array_column($rows, 2));
        $bar = static fn(int $v, int $i): string => "<td class=\"bar\"><svg viewBox=\"0 0 100 10\" preserveAspectRatio=\"none\" aria-hidden=\"true\"><rect class=\"s$i\" width=\"" . round(100 * $v / $most, 1)
            . '" height="10"/></svg></td><td class="n"><span class="hide">' . View::h($names[$i - 1]) . ': </span>' . number_format($v) . '</td>';
        $out = '<div class="chart">' . self::key($names) . '<table class="bars pairs">';
        foreach ($rows as [$words, $a, $b]) {
            $out .= '<tbody><tr><th scope="rowgroup" rowspan="2">' . View::h($words) . '</th>' . $bar($a, 1) . '</tr><tr>' . $bar($b, 2) . '</tr></tbody>';
        }
        return "$out</table></div>";
    }

    /** @param list<string> $names */
    private static function key(array $names): string
    {
        return '<ul class="key">' . implode('', array_map(static fn(int $i, string $w): string => '<li class="s' . ($i + 1) . '">' . View::h($w) . '</li>', array_keys($names), $names)) . '</ul>';
    }

    /** The end of the scale: a round number whose half is one as well. */
    private static function top(int $most): int
    {
        for ($ten = 1; ; $ten *= 10) {
            foreach ([2, 4, 6, 10] as $n) {
                if ($n * $ten >= $most) {
                    return $n * $ten;
                }
            }
        }
    }

    private static function short(float|int $v): string
    {
        return match (true) {
            $v >= 1_000_000 => round($v / 1_000_000, 1) . 'M',
            $v >= 10_000 => round($v / 1000, 1) . 'K',
            default => number_format($v),
        };
    }
}
