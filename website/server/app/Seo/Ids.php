<?php
declare(strict_types=1);

namespace Site\Seo;

use Site\{Refused, Text};

/**
 * The IDs and codes from Google and Microsoft that the owner types into the dashboard. Each function gives
 * back the clean value, or '' for an empty field, and refuses everything else with words that can be shown.
 */
final class Ids
{
    /** The measurement ID of a web data stream in Google Analytics: G- and ten letters or digits. */
    public static function ga4(mixed $raw): string
    {
        $id = strtoupper(Text::line($raw));
        return $id === '' || preg_match('/^G-[A-Z0-9]{10}$/D', $id)
            ? $id : throw new Refused(422, 'a measurement ID: G- and ten letters or digits. It stands in Google Analytics under Admin, Data streams.');
    }

    /** The ID of a web container in Google Tag Manager. */
    public static function gtm(mixed $raw): string
    {
        $id = strtoupper(Text::line($raw));
        return $id === '' || preg_match('/^GTM-[A-Z0-9]{6,8}$/D', $id)
            ? $id : throw new Refused(422, 'a container ID: GTM- and six to eight letters or digits.');
    }

    /** The code that proves to Google Search Console whose website this is. The whole tag may be pasted. */
    public static function google(mixed $raw): string
    {
        $code = self::code($raw, 'google-site-verification');
        return $code === '' || preg_match('/^[\w-]{20,100}$/D', $code)
            ? $code : throw new Refused(422, 'the code from Google Search Console: only what stands in content="...", or the whole tag.');
    }

    /** The same for Bing Webmaster Tools: 32 digits and letters from A to F. */
    public static function bing(mixed $raw): string
    {
        $code = self::code($raw, 'msvalidate.01');
        return $code === '' || preg_match('/^[0-9A-F]{32}$/Di', $code)
            ? $code : throw new Refused(422, 'the code from Bing Webmaster Tools: the 32 signs in content="...", or the whole tag.');
    }

    /** What somebody copied: the code, the tag `<meta name="..." content="code" />`, or `name=code`. */
    private static function code(mixed $raw, string $name): string
    {
        $line = Text::line($raw);
        if (str_starts_with($line, '<')) {
            // A tag of another service is no code for this one.
            return preg_match('/\bname=(["\'])' . preg_quote($name, '/') . '\1/i', $line)
                && preg_match('/\bcontent=(["\'])([^"\']*)\1/i', $line, $found) ? trim($found[2]) : $line;
        }
        return str_starts_with($line, "$name=") ? substr($line, strlen($name) + 1) : $line;
    }
}
