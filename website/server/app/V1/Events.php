<?php
declare(strict_types=1);

namespace Site\V1;

use Site\Db;

/** What happened to an account. The customer reads it themselves, so it holds no address and no secret. */
final class Events
{
    /**
     * @param string $what a short name that our own pages translate: registered, signed_in, linked_email,
     *   linked_google, device_removed, signed_out_all, token_reused, suspended, restored, exported
     */
    public static function add(int $customer, string $what, string $words): void
    {
        Db::insert('customer_events', [
            'customer_id' => $customer, 'what' => $what, 'words' => mb_substr($words, 0, 200), 'created_at' => Db::now(),
        ]);
    }

    /** The newest first. @return list<array{what:string,words:string,at:?string}> */
    public static function last(int $customer, int $most = 50): array
    {
        return array_map(
            static fn(array $r): array => ['what' => $r['what'], 'words' => $r['words'], 'at' => Id::time($r['created_at'])],
            Db::rows('SELECT what, words, created_at FROM customer_events WHERE customer_id = ? ORDER BY id DESC LIMIT ?', [$customer, $most]),
        );
    }
}
