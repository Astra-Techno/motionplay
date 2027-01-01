<?php
/**
 * What a test cannot do from a browser, or would wait minutes for. Run by hand or by the tests, never by a web server:
 *   SITE_CONFIG=FOLDER/config.php php tool.php COMMAND [ADDRESS]
 * It works only with the server that prepare.php made.
 */
declare(strict_types=1);

PHP_SAPI === 'cli' || exit;
require __DIR__ . '/../../../website/server/app/boot.php';

use Site\{Auth, Config, Db, Mails};
use Site\V1\{Cohorts, Customers, Grants, News};

if (Config::get('allow_http') !== true || !str_ends_with((string) Config::get('db.name'), '_test')) {
    fwrite(STDERR, "Only with a test server.\n");
    exit(1);
}
[, $do, $address] = $argv + [1 => '', 2 => ''];
$customer = static fn(): int => (int) (Db::value('SELECT id FROM customers WHERE email_key = ?', [Customers::key($address)]) ?? throw new RuntimeException("no customer $address"));
$team = static fn(): array => Db::row("SELECT * FROM users WHERE role = 'owner' ORDER BY id LIMIT 1") ?? [];
$person = static function (string $name, string $role): array {
    $email = strtolower($name) . bin2hex(random_bytes(4)) . '@example.test';
    $password = 'nine quiet rivers run';
    $id = Auth::add($name, $email, $role);
    Auth::setPassword($id, $password);
    return ['id' => $id, 'email' => $email, 'password' => $password];
};
/** For the pictures: a game that rests, something to announce, and a group whose members have a badge. */
$show = static function (array $by): array {
    Db::run("UPDATE games SET enabled = 0 WHERE id = 'brain-jump'");
    News::save(null, News::read([
        'kind' => 'game', 'title_en' => 'A new sky', 'words_en' => 'Skybound now has a night. Jump in and try it.',
        'title_ta' => 'புதிய வானம்', 'words_ta' => 'Skybound விளையாட்டில் இப்போது இரவும் உண்டு. விளையாடிப் பாருங்கள்.', 'enabled' => '1',
    ]), $by['id']);
    $group = Cohorts::save(0, ['name' => 'Founding members', 'code' => 'founding', 'badge' => 'Founding Member', 'from' => gmdate('Y-m-d', time() - 200 * 86400)], $by);
    Grants::give(['cohort' => $group], ['type' => 'all_games', 'resource' => '', 'kind' => 'founding', 'note' => 'Thanks for being early'], $by);
    return ['members' => Cohorts::apply($group, $by)];
};
echo json_encode(match ($do) {
    // Somebody waited too long.
    'expire' => ['codes' => Db::run('UPDATE customer_challenges SET expires_at = ? WHERE email_key = ? AND consumed_at IS NULL', [Db::now(-1), Customers::key($address)])->rowCount()],
    // The same as the button of the team, for tests that are not about the dashboard.
    'suspend' => [Customers::suspend($customer(), 'a test', $team() ?: Db::row('SELECT * FROM users WHERE id = ?', [$person('Olivia', 'owner')['id']]))],
    'restore' => [Customers::restore($customer(), $team())],
    // What is left of somebody: how many rows with this address, or hanging on it.
    'left' => array_map(static fn(string $sql): int => (int) Db::value($sql, [Customers::key($address)]), [
        'customers' => 'SELECT COUNT(*) FROM customers WHERE email_key = ?',
        'identities' => 'SELECT COUNT(*) FROM customer_identities WHERE subject = ?',
        'challenges' => 'SELECT COUNT(*) FROM customer_challenges WHERE email_key = ?',
    ]),
    'owner' => $person('Olivia', 'owner'),
    'show' => $show(Db::row('SELECT * FROM users WHERE id = ?', [$person('Olivia', 'owner')['id']])),
    // Every test signs somebody of the team in from this same computer.
    'unlimit' => ['gone' => Db::run('DELETE FROM limits')->rowCount()],
    default => throw new RuntimeException("no command $do"),
}, JSON_THROW_ON_ERROR), "\n";
// The mail about it goes out now, as it does after the press of a button in the dashboard.
in_array($do, ['suspend', 'restore'], true) && Mails::sendDue();
