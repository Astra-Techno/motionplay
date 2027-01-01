<?php
declare(strict_types=1);

namespace Site\Desk;

use Site\{Admin, After, Contract, Db, Refused, Settings, Text, V1};
use Site\V1\{CustomerBook, Grants};

/** The dashboard's pages about the people with an account: the list, and one customer with what the team may do. */
final class Players
{
    public const PAGES = ['customers' => 'customers', 'customer' => 'customers'];
    public const ACTIONS = [
        'customer-pause' => 'customers-change', 'customer-open' => 'customers-change', 'customer-sign-out' => 'customers-change',
        'customer-device' => 'customers-change', 'customer-give' => 'customers-change', 'customer-take-back' => 'customers-change',
        'customer-export' => 'customers-change', 'customer-delete' => 'customers-change',
    ];
    public const SAID = [
        'customer-paused' => 'The account is paused. All its devices are signed out.', 'customer-open' => 'The account is open again. They can sign in.',
        'customer-same' => 'It was like that already, so nothing was changed.', 'customer-out' => 'Signed out on all devices.', 'customer-device' => 'The device is signed out and off the list.',
        'customer-given' => 'Given. It counts at once.', 'customer-taken' => 'Taken back.', 'customer-deleted' => 'The account and everything in it is deleted. A last mail tells them.',
    ];
    public const MENU = [['customers', 'Customers', 'account', 'customers']];
    public const UNDER = ['customer' => 'customers'];
    private const PAGE = 25;

    /** @param array<string,mixed> $q @param array<string,mixed> $user @return array<string,mixed> */
    public static function data(string $p, array $q, array $user): array
    {
        if ($p === 'customer') {
            return CustomerBook::one((int) (is_scalar($q['id'] ?? null) ? $q['id'] : 0)) + ['kinds' => Contract::file('devices')['kinds'], 'games' => array_column(V1\Games::all(), 'name', 'id')];
        }
        $filter = CustomerBook::filter($q);
        return [
            'filter' => $filter['is'], 'wrong' => $filter['wrong'], 'counts' => CustomerBook::counts(),
            // With a filter that cannot be read nobody is shown, rather than everybody.
            'found' => $filter['wrong'] === [] ? CustomerBook::page($filter, (int) (is_scalar($q['n'] ?? null) ? $q['n'] : 1), self::PAGE) : ['items' => [], 'page' => 1, 'per' => self::PAGE, 'total' => 0],
            'plans' => array_column(Db::rows('SELECT code, name FROM plans ORDER BY id'), 'name', 'code'),
            'cohorts' => array_column(Db::rows('SELECT code, name FROM cohorts ORDER BY name'), 'name', 'code'),
        ];
    }

    /** What can be given, as the choices of the form. @param array<string,string> $games @return array<string,string> */
    public static function gifts(array $games): array
    {
        $out = ['all_games:' => 'All games'];
        foreach ($games as $id => $name) {
            $out["game:$id"] = $name;
        }
        foreach (Grants::FEATURES as $id => $name) {
            $out["feature:$id"] = $name;
        }
        return $out;
    }

    /** "Living room TV" or, without a name, its kind. @param array<string,mixed> $d @param array<string,string> $kinds */
    public static function device(array $d, array $kinds): string
    {
        return $d['name'] !== '' ? $d['name'] : ($kinds[$d['kind']] ?? $d['kind']);
    }

    /** @param array<string,mixed> $user @param array<string,mixed> $in @param array<string,mixed> $q */
    public static function run(string $do, array $user, array $in, array $q): void
    {
        $id = (int) (is_scalar($in['id'] ?? null) ? $in['id'] : 0);
        $why = $in['why'] ?? '';
        $line = static fn(string $k): string => Text::line($in[$k] ?? '');
        $said = null;
        switch ($do) {
            case 'customer-pause':
                $said = CustomerBook::setStatus($id, 'suspended', $why, $user) ? 'customer-paused' : 'customer-same';
                break;
            case 'customer-open':
                $said = CustomerBook::setStatus($id, 'active', $why, $user) ? 'customer-open' : 'customer-same';
                break;
            case 'customer-sign-out':
                CustomerBook::signOut($id, $why, $user);
                $said = 'customer-out';
                break;
            case 'customer-device':
                CustomerBook::removeDevice($id, $line('device'), $why, $user);
                $said = 'customer-device';
                break;
            case 'customer-give':
                [$type, $resource] = explode(':', $line('what'), 2) + [1 => ''];
                CustomerBook::give($id, ['type' => $type, 'resource' => $resource, 'kind' => $line('kind'), 'endsAt' => Games::dayEnd($line('until'))], $why, $user);
                $said = 'customer-given';
                break;
            case 'customer-take-back':
                CustomerBook::takeBack($id, (int) $line('grant'), $why, $user);
                $said = 'customer-taken';
                break;
            case 'customer-export':
                $data = CustomerBook::export($id, $why, $user);
                Admin::file(
                    'customer-' . substr($data['account']['id'], 0, 8) . '-' . Settings::today() . '.json',
                    'application/json',
                    (string) json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE),
                );
                return;
            case 'customer-delete':
                CustomerBook::delete($id, $line('email'), $why, $user);
                Admin::go('customers', ['said' => 'customer-deleted']);
                self::mails();
                return;
            default:
                throw new Refused(404, 'There is no such action.');
        }
        Admin::go('customer', ['id' => $id, 'said' => $said]);
        self::mails();
    }

    /** The customer hears of it: their mail goes out after the answer. */
    private static function mails(): void
    {
        if (V1\Router::$after) {
            header('Content-Length: 0');
            After::answer();
        }
    }
}
