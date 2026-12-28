<?php
declare(strict_types=1);

namespace Site;

/** The lists that the website and the server share: contracts/enquiry.json. */
final class Contract
{
    /** @var array<string,mixed>|null */
    private static ?array $all = null;

    /** @return list<string> */
    public static function list(string $name): array
    {
        return self::all()[$name];
    }

    public static function longest(string $field): int
    {
        return self::all()['longest'][$field];
    }

    /** @return array<string,mixed> */
    private static function all(): array
    {
        if (self::$all === null) {
            // On the hosting it lies in the private folder, in the repository beside `server`.
            foreach ([ROOT . '/contracts/enquiry.json', ROOT . '/../contracts/enquiry.json'] as $file) {
                if (is_file($file)) {
                    self::$all = json_decode((string) file_get_contents($file), true, 8, JSON_THROW_ON_ERROR);
                    break;
                }
            }
        }
        return self::$all ?? throw new NotReady('contracts/enquiry.json is missing');
    }
}
