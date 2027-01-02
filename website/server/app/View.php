<?php
declare(strict_types=1);

namespace Site;

/** Pieces of the dashboard's pages. Everything that is shown goes through `h`. */
final class View
{
    /** What was typed in a form that was refused, to show it again. @var array<string,mixed> */
    public static array $typed = [];

    public static function h(mixed $v): string
    {
        return Text::html($v);
    }

    /** @param array<string,mixed> $with */
    public static function page(string $view, array $with = []): string
    {
        extract($with, EXTR_SKIP);
        ob_start();
        try {
            require __DIR__ . "/views/$view.php";
            return (string) ob_get_contents();
        } finally {
            ob_end_clean();
        }
    }

    /** @param array<string,mixed> $q */
    public static function link(string $p, array $q = []): string
    {
        return '?' . http_build_query(['p' => $p] + array_filter($q, static fn($v) => $v !== null && $v !== ''));
    }

    /** Hidden parts that every form needs. */
    public static function form(string $do): string
    {
        return '<input type="hidden" name="do" value="' . self::h($do) . '">'
            . '<input type="hidden" name="t" value="' . self::h(Admin::formToken()) . '">';
    }

    /**
     * A field with its label.
     * @param array<string,mixed> $more type, help, options, rows, wrong (what is wrong with it), and any attribute
     */
    public static function field(string $name, string $label, mixed $value = '', array $more = []): string
    {
        $type = $more['type'] ?? 'text';
        $help = $more['help'] ?? '';
        $options = $more['options'] ?? null;
        $wrong = $more['wrong'] ?? '';
        unset($more['type'], $more['help'], $more['options'], $more['wrong']);
        if (is_string(self::$typed[$name] ?? null) && $type !== 'password' && $type !== 'checkbox') {
            $value = self::$typed[$name];
        }
        $id = 'f-' . trim((string) preg_replace('/[^a-z0-9]+/i', '-', $name), '-') . ($more['key'] ?? '');
        unset($more['key']);
        $attr = '';
        $about = trim(($wrong !== '' ? "$id-wrong " : '') . ($help !== '' ? "$id-help" : ''));
        foreach ($more + ($about !== '' ? ['aria-describedby' => $about] : []) + ($wrong !== '' ? ['aria-invalid' => 'true'] : []) as $k => $v) {
            $attr .= $v === true ? " $k" : ($v === false ? '' : " $k=\"" . self::h($v) . '"');
        }
        $n = self::h($name);
        $amiss = $wrong !== '' ? "<span class=\"wrong\" id=\"$id-wrong\">" . self::h(mb_strtoupper(mb_substr($wrong, 0, 1)) . mb_substr($wrong, 1)) . '</span>' : '';
        $note = $amiss . ($help !== '' ? "<small id=\"$id-help\">" . self::h($help) . '</small>' : '');
        if ($type === 'checkbox') {
            return "<label class=\"check\"><input type=\"checkbox\" id=\"$id\" name=\"$n\" value=\"1\"" . ($value ? ' checked' : '')
                . "$attr><span>" . self::h($label) . "$note</span></label>";
        }
        $input = match (true) {
            $options !== null => "<select id=\"$id\" name=\"$n\"$attr>" . self::options($options, (string) $value) . '</select>',
            $type === 'area' => "<textarea id=\"$id\" name=\"$n\"$attr>\n" . self::h($value) . '</textarea>',
            default => "<input id=\"$id\" name=\"$n\" type=\"$type\" value=\"" . self::h($value) . "\"$attr>",
        };
        return "<div class=\"field\"><label for=\"$id\">" . self::h($label) . "</label>$input$note</div>";
    }

    /** @param array<string|int,string> $options */
    public static function options(array $options, string $now): string
    {
        $out = '';
        foreach ($options as $value => $words) {
            $out .= '<option value="' . self::h($value) . '"' . ((string) $value === $now ? ' selected' : '') . '>' . self::h($words) . '</option>';
        }
        return $out;
    }

    public static function stage(string $stage): string
    {
        return '<span class="stage stage-' . self::h($stage) . '">' . self::h(Labels::stage($stage)) . '</span>';
    }

    /** The mark of a quick enquiry. */
    public static function quick(string $form): string
    {
        return $form === 'full' ? '' : '<em class="tag">' . ($form === 'added' ? 'Quick, details added' : 'Quick') . '</em>';
    }

    public static function day(?string $day): string
    {
        return $day ? date('j M Y', strtotime($day)) : '';
    }

    /** "3 days ago", with the exact time behind it. */
    public static function ago(string $utc): string
    {
        $s = max(0, time() - (int) strtotime("$utc UTC"));
        $words = match (true) {
            $s < 90 => 'just now',
            $s < HOUR => intdiv($s, 60) . ' min ago',
            $s < 2 * HOUR => 'an hour ago',
            $s < DAY => intdiv($s, HOUR) . ' hours ago',
            $s < 2 * DAY => 'yesterday',
            $s < 14 * DAY => intdiv($s, DAY) . ' days ago',
            default => Settings::time($utc, 'j M Y'),
        };
        return '<time datetime="' . self::h(str_replace(' ', 'T', $utc) . 'Z') . '" title="' . self::h(Settings::time($utc)) . '">' . $words . '</time>';
    }

    /** "Chrome on Windows" from what a browser says about itself. */
    public static function device(string $agent): string
    {
        $first = static function (array $list) use ($agent): ?string {
            foreach ($list as $sign => $name) {
                if (str_contains($agent, $sign)) {
                    return $name;
                }
            }
            return null;
        };
        $browser = $first(['Edg' => 'Edge', 'OPR' => 'Opera', 'SamsungBrowser' => 'Samsung Internet', 'Firefox' => 'Firefox', 'FxiOS' => 'Firefox', 'Chrome' => 'Chrome', 'CriOS' => 'Chrome', 'Safari' => 'Safari']);
        $on = $first(['iPhone' => 'iPhone', 'iPad' => 'iPad', 'Android' => 'Android', 'Windows' => 'Windows', 'Mac OS' => 'Mac', 'Linux' => 'Linux']);
        return $browser && $on ? "$browser on $on" : ($browser ?? $on ?? 'Unknown device');
    }

    /**
     * Bars for one measure: one colour, longest first, the number beside each.
     * @param list<array{0:string,1:int,2?:string}> $rows words, number, link
     */
    public static function bars(array $rows): string
    {
        if ($rows === []) {
            return '<p class="none">Nothing in this time.</p>';
        }
        $most = max(1, ...array_column($rows, 1));
        $out = '<table class="bars"><tbody>';
        foreach ($rows as $r) {
            $words = isset($r[2]) ? '<a href="' . self::h($r[2]) . '">' . self::h($r[0]) . '</a>' : self::h($r[0]);
            $w = round(100 * $r[1] / $most, 1);
            $out .= "<tr><th scope=\"row\">$words</th><td class=\"bar\"><svg viewBox=\"0 0 100 10\" preserveAspectRatio=\"none\" aria-hidden=\"true\"><rect width=\"$w\" height=\"10\"/></svg></td><td class=\"n\">{$r[1]}</td></tr>";
        }
        return "$out</tbody></table>";
    }

    /** @param array<string,mixed> $q @param array{0:string,1:string} $words back and on */
    public static function pages(string $p, array $q, int $page, int $total, int $size, array $words = ['Newer', 'Older']): string
    {
        $last = max(1, (int) ceil($total / $size));
        if ($last === 1) {
            return '';
        }
        $go = static fn(int $n, string $w, bool $on) => $on
            ? '<a class="button quiet" href="' . self::h(self::link($p, ['n' => $n] + $q)) . "\">$w</a>"
            : "<span class=\"button quiet off\" aria-hidden=\"true\">$w</span>";
        return '<nav class="pages" aria-label="Pages">' . $go($page - 1, $words[0], $page > 1)
            . "<span>Page $page of $last</span>" . $go($page + 1, $words[1], $page < $last) . '</nav>';
    }

    /** A file of the dashboard, asked for again after an update. */
    public static function asset(string $name): string
    {
        // Browsers keep these for a week; the end of the address changes with the file.
        $file = dirname((string) ($_SERVER['SCRIPT_FILENAME'] ?? '')) . "/assets/$name";
        $code = is_file($file) ? dechex((int) filemtime($file)) : '1';
        return "assets/$name?v=$code";
    }

    /** An icon from the page's own drawing sheet. */
    public static function icon(string $name): string
    {
        return "<svg class=\"icon\" aria-hidden=\"true\"><use href=\"" . self::asset('icons.svg') . "#$name\"/></svg>";
    }
}
