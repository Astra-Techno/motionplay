<?php
declare(strict_types=1);

namespace Site;

/**
 * Names that somebody typed for a player: short, no numbers to call, no addresses. On the public top 10
 * no bad words either.
 */
final class Nickname
{
    /**
     * Roots of words that no name may hold, in English and in Tamil written both ways. Coded, so
     * that the list can be read past. The owner adds more in the dashboard.
     */
    private const ROOTS = 'ZnVjayxiaXRjaCxjdW50LGRpY2toZWFkLHB1c3N5LHNsdXQsd2hvcmUsbmlnZ2VyLG5pZ2dhLGZhZ2dvdCxyYXBpc3QscGVuaXMsdmFnaW5hLGhpdGxlcixiYXN0YXJkLGFzc2hvbGUsd2Fua2VyLGJ1bGxzaGl0LHRoZXZkaXlhLHRoZXZpZGl5YSxvb21idSx0aGF5b2xpLGt1dGhpeWEsYmhlbmNob2QsbWFkYXJjaG9kLGNodXRpeWE=';
    /**
     * Refused only as a word of their own, because good names hold them: Akshit, Shital, Pornima,
     * Pundarik, Nazia.
     */
    private const ALONE = [
        'shit', 'shitty', 'porn', 'porno', 'nazi', 'boobs', 'punda', 'pundai', 'ass', 'sex', 'cum', 'tits',
        'fck', 'fuk', 'rape', 'ootha', 'otha', 'baadu', 'dick', 'cock', 'poop', 'sunni', 'gaand', 'randi',
    ];
    private const TAMIL = ['தேவ்டியா', 'தேவிடியா', 'புண்ட', 'ஓத்தா', 'ஒத்தா', 'சுன்னி', 'கூதி', 'தாயோளி', 'ஊம்ப'];

    /** The name as it may stand on the list, or null. */
    public static function read(mixed $raw): ?string
    {
        $name = self::plain($raw, 12);
        return $name === null || self::isBad($name) ? null : $name;
    }

    /** A name without a number to call or an address, or null. What only a family sees needs no more. */
    public static function plain(mixed $raw, int $most): ?string
    {
        $name = Text::line($raw);
        if ($name === '' || mb_strlen($name) > $most) {
            return null;
        }
        // Letters of any script, numbers, and what stands between the parts of a name.
        if (!preg_match("/^[\p{L}\p{M}\p{N}\x{200C}\x{200D} _.'-]+$/u", $name) || !preg_match('/\p{L}/u', $name)) {
            return null;
        }
        if (preg_match('/\p{N}{5,}/u', (string) preg_replace('/\P{N}+/u', '', $name))
            || preg_match('/(www\.|\.(com|in|net|org|app|io|co|me)\b)/i', $name)) {
            return null;
        }
        return $name;
    }

    private static function isBad(string $name): bool
    {
        $small = mb_strtolower($name);
        // f.u-c_k, FUUUCK and sh1t are the same words.
        $plain = strtr($small, ['0' => 'o', '1' => 'i', '3' => 'e', '4' => 'a', '5' => 's', '7' => 't', '8' => 'b', '9' => 'g']);
        $joined = (string) preg_replace('/[^\p{L}\p{M}]+/u', '', $plain);
        $once = (string) preg_replace('/(.)\1+/u', '$1', $joined);
        $words = preg_split('/[^\p{L}\p{M}]+/u', $plain) ?: [];
        if (array_intersect($words, self::ALONE) !== []) {
            return true;
        }
        $roots = [...explode(',', base64_decode(self::ROOTS)), ...self::TAMIL, ...array_map('mb_strtolower', Settings::get('top10.blocked'))];
        foreach ($roots as $root) {
            // "xxx" would become "x", which stands in many good names.
            $short = (string) preg_replace('/(.)\1+/u', '$1', $root);
            if ($root !== '' && (str_contains($small, $root) || str_contains($joined, $root)
                || (mb_strlen($short) >= 3 && str_contains($once, $short)))) {
                return true;
            }
        }
        return false;
    }
}
