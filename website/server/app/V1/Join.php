<?php
declare(strict_types=1);

namespace Site\V1;

use Site\Contract;

/**
 * Joins two documents of progress (website/contracts/progress.json). The order does not matter, nor how
 * often the same one comes: so a device that was offline for a week, or sends twice, spoils nothing.
 *
 * Where something has a limit, the same ones stay whatever came first: the first of the alphabet, and
 * of the installations of a count the highest. Anything else would depend on the order.
 */
final class Join
{
    private const PARTS = ['best', 'low', 'set', 'count', 'prefs'];
    /** Names and words: what program code uses. Not what people write. */
    private const WORD = '/^[A-Za-z0-9_][A-Za-z0-9 _.:\/-]*$/D';
    /** Names that mean something of their own in the games' language. */
    private const NEVER = ['__proto__', 'constructor', 'prototype'];
    private const TEXT = 200;
    private const NUMBER = 1e12;

    /** @param array<string,mixed> $a @param array<string,mixed> $b @return array<string,mixed> */
    public static function docs(array $a, array $b): array
    {
        $most = Contract::file('progress')['limits'];
        $out = [];
        foreach (self::PARTS as $part) {
            $joined = [];
            foreach ([$a[$part] ?? [], $b[$part] ?? []] as $side) {
                foreach ($side as $name => $value) {
                    $value = match ($part) {
                        'set' => self::words($value, $most['setLength']),
                        'count' => self::readings($value, $most['names']),
                        'prefs' => ['v' => self::number($value['v']), 'at' => self::at($value['at'])],
                        default => self::number($value),
                    };
                    $joined[$name] = !isset($joined[$name]) ? $value : match ($part) {
                        'best' => max($joined[$name], $value),
                        'low' => min($joined[$name], $value),
                        'set' => self::words([...$joined[$name], ...$value], $most['setLength']),
                        'count' => self::readings(self::higher($joined[$name], $value), $most['names']),
                        'prefs' => self::newer($joined[$name], $value),
                    };
                }
            }
            $joined = array_filter($joined, static fn(mixed $v): bool => $v !== []);
            ksort($joined, SORT_STRING);
            if ($joined !== []) {
                $out[$part] = array_slice($joined, 0, $most['names'], true);
            }
        }
        ksort($out);
        return $out;
    }

    /** What a device sent, if it keeps to the limits; otherwise what is wrong: `invalid` or `too_long`. */
    public static function wrong(mixed $doc): ?string
    {
        $most = Contract::file('progress')['limits'];
        if (!is_array($doc) || array_diff(array_keys($doc), self::PARTS) !== []) {
            return 'invalid';
        }
        foreach ($doc as $part => $names) {
            if (!is_array($names)) {
                return 'invalid';
            }
            if (count($names) > $most['names']) {
                return 'too_long';
            }
            foreach ($names as $name => $v) {
                if (!self::isWord((string) $name, $most['nameLength'])) {
                    return strlen((string) $name) > $most['nameLength'] ? 'too_long' : 'invalid';
                }
                $fine = match ($part) {
                    'best', 'low' => self::isNumber($v),
                    'set' => is_array($v) && array_is_list($v) && array_filter($v, static fn(mixed $w): bool => !is_string($w) || !self::isWord($w, $most['wordLength'])) === [],
                    'count' => is_array($v) && array_filter($v, static fn(mixed $n): bool => !self::isNumber($n) || $n < 0) === []
                        && array_filter(array_keys($v), static fn(mixed $k): bool => !self::isWord((string) $k, $most['nameLength'])) === [],
                    'prefs' => is_array($v) && count($v) === 2 && array_key_exists('v', $v) && self::isChoice($v['v']) && Id::when($v['at'] ?? null) !== null,
                };
                if (!$fine) {
                    return 'invalid';
                }
                if (($part === 'set' && count($v) > $most['setLength']) || ($part === 'count' && count($v) > $most['names'])) {
                    return 'too_long';
                }
            }
        }
        return strlen(self::json($doc)) > self::bytes() ? 'too_long' : null;
    }

    /** As it is kept. Names may be digits only, and stay names all the same. @param array<string,mixed> $doc */
    public static function json(array $doc): string
    {
        return self::text(self::shown($doc));
    }

    /** As it goes out: what has names is an object, also when it is empty. @param array<string,mixed> $doc */
    public static function shown(array $doc): object
    {
        foreach ($doc as $part => $names) {
            $doc[$part] = (object) ($part === 'count' ? array_map(static fn(array $v): object => (object) $v, $names) : $names);
        }
        return (object) $doc;
    }

    public static function bytes(): int
    {
        return Contract::file('progress')['limits']['bytes'];
    }

    private static function text(mixed $v): string
    {
        // Written the way a browser writes it, because two choices at the same moment are compared as text.
        return (string) json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_LINE_TERMINATORS | JSON_INVALID_UTF8_SUBSTITUTE);
    }

    private static function isWord(string $v, int $most): bool
    {
        return strlen($v) <= $most && preg_match(self::WORD, $v) === 1 && !in_array($v, self::NEVER, true);
    }

    private static function isNumber(mixed $v): bool
    {
        return (is_int($v) || is_float($v)) && abs($v) <= self::NUMBER;
    }

    private static function isChoice(mixed $v): bool
    {
        return is_bool($v) || (is_string($v) && mb_strlen($v) <= self::TEXT && !preg_match('/\p{Cc}/u', $v))
            // Smaller ones are written differently by PHP and by browsers.
            || (self::isNumber($v) && ($v == 0 || abs($v) >= 0.0001));
    }

    /** 40.0 is 40. */
    private static function number(mixed $v): mixed
    {
        return is_float($v) && floor($v) === $v && abs($v) <= self::NUMBER ? (int) $v : $v;
    }

    /** One way to write one moment: without noughts at the end of the fraction. */
    private static function at(string $v): string
    {
        return str_contains($v, '.') ? rtrim(rtrim(rtrim($v, 'Z'), '0'), '.') . 'Z' : $v;
    }

    /** @param list<string> $words @return list<string> */
    private static function words(array $words, int $most): array
    {
        $words = array_values(array_unique($words));
        sort($words, SORT_STRING);
        return array_slice($words, 0, $most);
    }

    /** @param array<string,mixed> $a @param array<string,mixed> $b @return array<string,mixed> */
    private static function higher(array $a, array $b): array
    {
        foreach ($b as $who => $n) {
            $a[$who] = isset($a[$who]) ? max($a[$who], $n) : $n;
        }
        return $a;
    }

    /** @param array<string,mixed> $all @return array<string,mixed> */
    private static function readings(array $all, int $most): array
    {
        $all = array_map(self::number(...), $all);
        if (count($all) > $most) {
            uksort($all, static fn(int|string $x, int|string $y): int => $all[$y] <=> $all[$x] ?: strcmp((string) $x, (string) $y));
            $all = array_slice($all, 0, $most, true);
        }
        ksort($all, SORT_STRING);
        return $all;
    }

    /** @param array{v:mixed,at:string} $a @param array{v:mixed,at:string} $b @return array{v:mixed,at:string} */
    private static function newer(array $a, array $b): array
    {
        // ".5Z" comes after "Z" in time, but before it in the alphabet of bytes.
        $when = static fn(array $c): string => str_pad(strtr($c['at'], ['Z' => '', '.' => '']), 26, '0');
        // Browsers compare letters in pairs of bytes.
        $words = static fn(array $c): string => mb_convert_encoding(self::text($c['v']), 'UTF-16BE', 'UTF-8');
        return (strcmp($when($a), $when($b)) ?: strcmp($words($a), $words($b))) >= 0 ? $a : $b;
    }
}
