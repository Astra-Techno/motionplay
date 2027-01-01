<?php
declare(strict_types=1);

namespace Site;

/** What the website and the server share: the files in contracts/. */
final class Contract
{
    /** @var array<string,array<string,mixed>> */
    private static array $all = [];

    /** @return list<string> */
    public static function list(string $name): array
    {
        return self::all()[$name];
    }

    /** Where the Android app and the text about it lie. */
    public static function app(string $name): string
    {
        return self::all('app')[$name];
    }

    public static function longest(string $field): int
    {
        return self::all()['longest'][$field];
    }

    /** One of the files as it is, such as `usage`. @return array<string,mixed> */
    public static function file(string $name): array
    {
        return self::all($name);
    }

    /** @return array<string,mixed> */
    private static function all(string $of = 'enquiry'): array
    {
        if (!isset(self::$all[$of])) {
            // On the hosting it lies in the private folder, in the repository beside `server`.
            foreach ([ROOT . "/contracts/$of.json", ROOT . "/../contracts/$of.json"] as $file) {
                if (is_file($file)) {
                    self::$all[$of] = json_decode((string) file_get_contents($file), true, 16, JSON_THROW_ON_ERROR);
                    break;
                }
            }
        }
        return self::$all[$of] ?? throw new NotReady("contracts/$of.json is missing");
    }
}
