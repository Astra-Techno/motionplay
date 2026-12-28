<?php
declare(strict_types=1);

namespace Site;

/** Who did what. No names, numbers or messages of enquirers are written here, only references. */
final class Audit
{
    /** @param array<string,mixed>|null $user */
    public static function add(?array $user, string $what, string $about = '', string $words = ''): void
    {
        Db::insert('audit', [
            'user_id' => $user['id'] ?? null,
            'who' => $user === null ? '' : $user['name'] . ' (' . mb_substr($user['email'], 0, 70) . ')',
            'what' => $what,
            'about' => mb_substr($about, 0, 80),
            'words' => mb_substr($words, 0, 400),
            'address' => PHP_SAPI === 'cli' ? '' : substr(Request::address(), 0, 45),
            'created_at' => Db::now(),
        ]);
    }
}
