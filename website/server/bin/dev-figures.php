<?php
/**
 * Only for a developer's own computer: fills the tables with INVENTED customers and figures, to look at
 * the dashboard. A banner on every page of the dashboard says so.
 *   php website/server/bin/dev-figures.php          makes them up (always the same ones)
 *   php website/server/bin/dev-figures.php clear    takes them out again
 * It refuses everywhere else, and it is not packed for the hosting.
 */
declare(strict_types=1);

PHP_SAPI === 'cli' || exit;
require __DIR__ . '/../app/boot.php';

use Site\{Config, Db, Settings, V1};

if (Config::get('allow_http') !== true || !preg_match('/_(test|dev)$/D', (string) Config::get('db.name'))) {
    fwrite(STDERR, "Only for a developer's computer: allow_http has to be true in config.php, and the name of the database has to end in _test or _dev.\n");
    exit(1);
}
$clear = static function (): void {
    Db::run("DELETE FROM customers WHERE email_key LIKE 'invented-%@example.test'");
    foreach (['usage_events', 'usage_active', 'usage_days'] as $table) {
        Db::run("DELETE FROM $table");
    }
    Settings::save('inventedData', false);
};
if (($argv[1] ?? '') === 'clear') {
    if (Settings::get('inventedData') !== true) {
        exit("There are no invented figures here.\n");
    }
    $clear();
    exit("The invented figures are gone.\n");
}
if (Settings::get('inventedData') !== true && Db::value('SELECT 1 FROM usage_events LIMIT 1') !== null) {
    fwrite(STDERR, "This database has figures of its own. Use another one.\n");
    exit(1);
}
$clear();
// First the banner: even half filled, it is there.
Settings::save('inventedData', true);

mt_srand(2027);
$chance = static fn(int $percent): bool => mt_rand(1, 100) <= $percent;
$one = static fn(array $of): mixed => $of[mt_rand(0, count($of) - 1)];
$id = static function (): string {
    $h = '';
    while (strlen($h) < 32) {
        $h .= sprintf('%08x', mt_rand());
    }
    return sprintf('%s-%s-4%s-8%s-%s', substr($h, 0, 8), substr($h, 8, 4), substr($h, 13, 3), substr($h, 17, 3), substr($h, 20, 12));
};
$games = array_keys(V1\Progress::games());
// Some games are played more than others.
$often = [...$games, ...array_slice($games, 0, 5), ...array_slice($games, 1, 2), $games[1]];
$people = [];
for ($i = 0; $i < 300; $i++) {
    $guest = $i >= 120;
    $age = mt_rand(0, 89);
    $kind = $one(['android-tv', 'android-tv', 'android-tv-box', 'android-phone', 'android-phone', 'desktop-browser', 'mobile-browser']);
    $who = Config::sign('usage-install', "invented $i");
    if (!$guest) {
        $at = Db::now(-86400 * $age - mt_rand(0, 40000));
        $customer = Db::insert('customers', [
            'public_id' => $id(), 'email' => "invented-$i@example.test", 'email_key' => "invented-$i@example.test", 'email_verified_at' => $at, 'name' => "Invented $i",
            'analytics' => 1, 'analytics_at' => $at, 'created_at' => $at, 'updated_at' => $at, 'last_login_at' => $at,
        ]);
        $who = V1\Usage::customer($customer);
        Db::insert('customer_devices', [
            'public_id' => $id(), 'customer_id' => $customer, 'install_hash' => hash('sha256', "invented $i"), 'name' => 'Invented device', 'kind' => $kind,
            'first_seen_at' => $at, 'last_seen_at' => Db::now(-86400 * mt_rand(0, $age)),
        ]);
        foreach (range(1, mt_rand(1, 4)) as $k) {
            Db::insert('players', ['public_id' => $id(), 'customer_id' => $customer, 'name' => "Player $k", 'avatar' => $one(V1\Players::AVATARS), 'access' => '{}', 'created_at' => $at, 'updated_at' => $at]);
        }
    }
    $people[] = [$guest ? 'install' : 'customer', $who, $kind, $age];
}
$events = $active = [];
foreach ($people as [$whoKind, $who, $kind, $age]) {
    $first = Settings::today(-$age);
    for ($ago = $age; $ago >= 0; $ago--) {
        if ($ago !== $age && !$chance($whoKind === 'customer' ? 24 : 12)) {
            continue;
        }
        $day = Settings::today(-$ago);
        $version = str_contains($kind, 'browser') ? '' : ($ago > 40 ? '1.0' : ($ago > 12 ? $one(['1.0', '1.1']) : $one(['1.1', '1.1', '1.2'])));
        $active[] = ['day' => $day, 'who_kind' => $whoKind, 'who' => $who, 'first_day' => $first, 'device_kind' => $kind, 'app_version' => $version];
        if ($ago > V1\Usage::rawDays()) {
            continue;
        }
        $add = static function (string $what, string $game = '', array $data = []) use (&$events, $id, $day, $whoKind, $who, $kind, $version): void {
            $events[] = [
                'event_id' => $id(), 'kind' => $what, 'who_kind' => $whoKind, 'who' => $who, 'game_id' => $game, 'device_kind' => $kind, 'app_version' => $version,
                'data' => (string) json_encode((object) $data), 'day' => $day, 'occurred_at' => "$day 12:00:00", 'received_at' => "$day 12:00:00",
            ];
        };
        $add('app_opened');
        foreach (range(1, mt_rand(1, 5)) as $ignored) {
            $game = $one($often);
            if ($chance(7)) {
                $add('camera_failed', $game, ['why' => $one(['permission_denied', 'permission_denied', 'no_camera', 'connection_failed', 'tracking_failed'])]);
                continue;
            }
            $add('camera_ok', $game, ['input' => 'camera']);
            $add('game_started', $game);
            $add(...($chance(78) ? ['game_completed', $game, ['seconds' => mt_rand(60, 240)]] : ['game_left', $game, ['seconds' => mt_rand(5, 90)]]));
        }
        if ($chance(4)) {
            $add('app_error', '', ['where' => $one(['game', 'stage', 'page']), 'code' => $one(['webgpu_lost', 'asset_missing', 'timeout'])]);
        }
    }
}
Db::together(static function () use ($events, $active): void {
    foreach (array_chunk($events, 400) as $some) {
        V1\Usage::ignore('usage_events', $some);
    }
    foreach (array_chunk($active, 400) as $some) {
        V1\Usage::ignore('usage_active', $some);
    }
});
foreach (array_unique(array_column($active, 'day')) as $day) {
    V1\Usage::sum($day);
}
echo 'INVENTED: ', count($people), ' customers and guests, ', count($events), " events. The dashboard says so on every page.\n";
