<?php
declare(strict_types=1);

namespace Site;

/**
 * Which build of the Android app the download button gives. Each main build of the app puts itself into
 * the public folder (website/tools/hosting/app-to-website.sh): movenwow.apk, and then this small text about it. Nothing
 * is asked for on the internet. Better no number than a wrong one: when the text is not about the file
 * beside it, nothing is said.
 */
final class AppVersion
{
    public const APP = 'movenwow.apk';
    public const ABOUT = 'movenwow-version.txt';
    private const MOST_BYTES = 4096;

    /**
     * `build`: when it was made, in seconds. `version`: 1.0, 1.1 and so on; null for a build from before
     * there were numbers.
     *
     * @return array{build:?int,size:?int,version:?string}
     */
    public static function now(): array
    {
        $none = ['build' => null, 'size' => null, 'version' => null];
        // find.php knows the public folder. The other folder is only for the tests.
        $folder = (string) Config::get('app_folder', defined('SITE_PUBLIC') ? SITE_PUBLIC : '');
        if ($folder === '' || !is_file("$folder/" . self::ABOUT) || !is_file("$folder/" . self::APP)) {
            return $none;
        }
        $is = self::parse((string) file_get_contents("$folder/" . self::ABOUT, false, null, 0, self::MOST_BYTES));
        return $is !== null && $is['size'] === filesize("$folder/" . self::APP) ? $is : $none;
    }

    /** Lines of name=value, as the app itself reads them. @return array{build:int,size:int,version:?string}|null */
    public static function parse(string $text): ?array
    {
        $is = [];
        foreach (['build' => '\d{10}', 'size' => '\d{5,9}', 'sha256' => '[0-9a-f]{64}'] as $name => $form) {
            if (!preg_match("/^$name=($form)\\s*\$/m", $text, $m)) {
                return null;
            }
            $is[$name] = $m[1];
        }
        // Made in the future, or before there was an app: not ours.
        if ((int) $is['build'] > time() + 86400 || (int) $is['build'] < 1_700_000_000) {
            return null;
        }
        $version = preg_match('/^version=(\d{1,3}\.\d{1,5})\s*$/m', $text, $m) ? $m[1] : null;
        return ['build' => (int) $is['build'], 'size' => (int) $is['size'], 'version' => $version];
    }
}
