<?php
use Site\{Config, Db, Settings, V1};
use Site\V1\{Id, Players, Usage};

part('Players of an account');
Settings::forget();
// Another part writes the sign-in. Here customers, devices, sessions and tokens are put in as Sessions reads them.
$accounts = ['accounts' => ['on' => true, 'two_step' => false]] + $config;
$write($accounts);
usleep(100000);

/** Puts a customer into the tables. */
function customer(string $name, array $with = []): int
{
    $mail = strtolower($name) . random_int(1, 1 << 40) . '@example.test';
    $id = Db::insert('customers', $with + [
        'public_id' => Id::make(), 'email' => $mail, 'email_key' => $mail, 'email_verified_at' => Db::now(), 'name' => $name,
        'created_at' => Db::now(), 'updated_at' => Db::now(),
    ]);
    Db::run("INSERT INTO customer_plans (customer_id, plan_id, starts_at, state, source, created_at) SELECT ?, id, ?, 'active', 'registration', ? FROM plans WHERE code = 'free'", [$id, Db::now(), Db::now()]);
    return $id;
}

/** An installation of the app: signed in when it has a customer. */
final class App
{
    public string $install;
    public string $access = '';
    public int $device = 0;
    public string $version = '1.4';
    public string $kind = 'android-tv';
    public string $lang = 'en';
    public Person $last;

    public function __construct(public Person $person, public ?int $customer = null, int $endsIn = 900)
    {
        $this->install = Id::make();
        if ($customer === null) {
            return;
        }
        $this->access = Site\Text::token();
        $this->device = Db::insert('customer_devices', [
            'public_id' => Id::make(), 'customer_id' => $customer, 'install_hash' => Config::sign('install', $this->install),
            'first_seen_at' => Db::now(), 'last_seen_at' => Db::now(),
        ]);
        $session = Db::insert('customer_sessions', [
            'customer_id' => $customer, 'device_id' => $this->device, 'client' => 'app', 'created_at' => Db::now(), 'last_used_at' => Db::now(),
            'ends_at' => Db::now(86400), 'last_end_at' => Db::now(86400),
        ]);
        Db::insert('customer_tokens', [
            'refresh_hash' => hash('sha256', Site\Text::token()), 'access_hash' => hash('sha256', $this->access), 'session_id' => $session,
            'created_at' => Db::now(), 'access_ends_at' => Db::now($endsIn),
        ]);
    }

    /** @return array<string,string> */
    public function head(): array
    {
        return ['X-Client' => 'app', 'X-Install' => $this->install, 'X-App-Version' => $this->version, 'X-Device' => $this->kind, 'X-Lang' => $this->lang, 'Content-Type' => 'application/json']
            + ($this->access === '' ? [] : ['Authorization' => "Bearer $this->access"]);
    }

    public function handle(string $method, string $path, mixed $data = null): CurlHandle
    {
        $real = in_array($method, ['PATCH', 'DELETE'], true) ? ['X-HTTP-Method-Override' => $method] : [];
        return $this->person->handle($real ? 'POST' : $method, "/api/v1/$path", $method === 'GET' ? null : json_encode($data ?? new stdClass()), $real + $this->head());
    }

    /** The answer, with its status as `status`. @return array<string,mixed> */
    public function ask(string $method, string $path, mixed $data = null): array
    {
        $c = $this->handle($method, $path, $data);
        $this->last = $this->person->read($c, (string) curl_exec($c));
        return ['status' => $this->last->status] + (array) $this->last->answer();
    }
}

$asha = customer('Asha', ['analytics' => 1]);
$ravi = customer('Ravi');
$tv = new App($new(), $asha);
$phone = new App($new(), $asha);
$phone->kind = 'android-phone';
$other = new App($new(), $ravi);
$guest = new App($new());

$write(['accounts' => ['on' => false]] + $config);
usleep(100000);
same([503, 'accounts_off'], [($x = $tv->ask('GET', 'profiles'))['status'], $x['error']], 'switched off: nothing is there');
$write($accounts);
usleep(100000);

same(401, $guest->ask('GET', 'profiles')['status'], 'a guest has no players here');
$x = $tv->ask('GET', 'profiles');
same([200, [], 0, 12], [$x['status'], $x['items'], $x['most'], count($x['avatars'])], 'none at first, and no limit');
$x = $tv->ask('POST', 'profiles', ['name' => '  Meena   K ', 'avatar' => 'peacock', 'ageGroup' => 'under8', 'lang' => 'ta', 'access' => ['seated' => true]]);
same(201, $x['status'], 'a player', $x);
$meena = $x['player'];
ok(Id::is($meena['id']) && $meena['name'] === 'Meena K' && $meena['ageGroup'] === 'under8' && $meena['difficulty'] === null, 'as the contract has it', $meena);
same(['seated' => true, 'lessFlash' => false, 'lessMotion' => false, 'bigText' => false], $meena['access'], 'every need is named');
$own = Id::make();
$x = $tv->ask('POST', 'profiles', ['id' => $own, 'name' => 'அருண்', 'avatar' => 'kite']);
same([$own, 'அருண்'], [$x['player']['id'] ?? null, $x['player']['name'] ?? null], 'with a number that the device made, and a Tamil name');
same($x['player'], $phone->ask('POST', 'profiles', ['id' => $own, 'name' => 'Somebody else', 'avatar' => 'fox'])['player'], 'the same number again is the same player');
same(2, $rows('players', 'customer_id = ?', [$asha]), 'and not a second one');

foreach ([
    'no name' => [['avatar' => 'fox'], ['name' => 'required']], 'only spaces' => [['name' => '  ', 'avatar' => 'fox'], ['name' => 'required']],
    'a long name' => [['name' => str_repeat('a', 21), 'avatar' => 'fox'], ['name' => 'too_long']],
    'a phone number' => [['name' => 'Ana 98 765', 'avatar' => 'fox'], ['name' => 'invalid']],
    'an address' => [['name' => 'ana@mail.test', 'avatar' => 'fox'], ['name' => 'invalid']], 'a web address' => [['name' => 'www.ana', 'avatar' => 'fox'], ['name' => 'invalid']],
    'markup' => [['name' => '<b>Ana</b>', 'avatar' => 'fox'], ['name' => 'invalid']], 'SQL' => [['name' => "x'; DROP TABLE x", 'avatar' => 'fox'], ['name' => 'invalid']],
    'a list as a name' => [['name' => ['a'], 'avatar' => 'fox'], ['name' => 'required']],
    'no such picture' => [['name' => 'Ana', 'avatar' => 'https://evil.test/x.png'], ['avatar' => 'invalid']],
    'a date of birth' => [['name' => 'Ana', 'avatar' => 'fox', 'ageGroup' => '2019-05-01'], ['ageGroup' => 'invalid']],
    'a need that is not there' => [['name' => 'Ana', 'avatar' => 'fox', 'access' => ['diagnosis' => true]], ['access' => 'invalid']],
    'a need in words' => [['name' => 'Ana', 'avatar' => 'fox', 'access' => ['seated' => 'yes']], ['access' => 'invalid']],
    'a bad number' => [['id' => '1 OR 1=1', 'name' => 'Ana', 'avatar' => 'fox'], ['id' => 'invalid']],
] as $what => [$data, $fields]) {
    $x = $tv->ask('POST', 'profiles', $data);
    same([422, 'invalid', $fields], [$x['status'], $x['error'] ?? '', $x['fields'] ?? null], "refused: $what");
}
$x = $tv->ask('POST', 'profiles', ['name' => "O'Neil -- x", 'avatar' => 'owl']);
same("O'Neil -- x", $x['player']['name'] ?? null, 'an apostrophe is a letter like others');
same(["O'Neil -- x"], array_column(Db::rows('SELECT name FROM players WHERE public_id = ?', [$x['player']['id'] ?? '']), 'name'), 'and kept as it is');
$tv->ask('DELETE', "profiles/{$x['player']['id']}");

$x = $phone->ask('PATCH', "profiles/{$meena['id']}", ['name' => 'Meena', 'difficulty' => 'easy', 'lang' => null, 'access' => ['bigText' => true]]);
same([200, 'Meena', 'easy', null, 'peacock'], [$x['status'], $x['player']['name'], $x['player']['difficulty'], $x['player']['lang'], $x['player']['avatar']], 'changed, and the rest stays');
same([true, true], [$x['player']['access']['seated'], $x['player']['access']['bigText']], 'one need more, the other stays');
same(422, $phone->ask('PATCH', "profiles/{$meena['id']}", ['name' => null])['status'], 'a name cannot be taken away');

part('Players of somebody else');
$id = $meena['id'];
foreach ([['PATCH', "profiles/$id", ['name' => 'Mine now']], ['DELETE', "profiles/$id", null], ['GET', "progress?profile=$id", null],
    ['POST', 'progress/sync', ['profile' => $id, 'items' => []]], ['DELETE', 'profiles/' . Id::make(), null], ['GET', 'progress?profile=1', null], ['GET', 'progress', null]] as [$m, $path, $data]) {
    $x = $other->ask($m, $path, $data);
    same([404, 'not_found'], [$x['status'], $x['error'] ?? ''], "$m $path: as if it were not there");
}
same('Meena', Db::value('SELECT name FROM players WHERE public_id = ?', [$id]), 'nothing happened to them');
same([], $other->ask('GET', 'profiles')['items'], 'nor do they see them');
same(201, $other->ask('POST', 'profiles', ['id' => $id, 'name' => 'Ravi jr', 'avatar' => 'fox'])['status'], 'the same number in another account is another player');
same(['Meena', 'Ravi jr'], array_column(Db::rows('SELECT name FROM players WHERE public_id = ? ORDER BY id', [$id]), 'name'), 'each account has its own');
$old = new App($new(), $asha, -10);
same(401, $old->ask('GET', 'profiles')['status'], 'an old token');
$c = $tv->person->handle('POST', '/api/v1/profiles', '{"name":"x","avatar":"fox"}', ['Origin' => 'https://evil.test', 'X-Client' => 'web', 'Content-Type' => 'application/json']);
same(403, $tv->person->read($c, (string) curl_exec($c))->status, 'sent by a page of another website');
$x = new App($new(), customer('Paused', ['status' => 'suspended']));
same([403, 'suspended'], [($y = $x->ask('GET', 'profiles'))['status'], $y['error']], 'a paused account');

part('So many players');
$crowd = customer('Crowd');
$big = new App($new(), $crowd);
Db::pdo()->beginTransaction();
foreach (range(1, 47) as $i) {
    Db::insert('players', ['public_id' => Id::make(), 'customer_id' => $crowd, 'name' => "P$i", 'avatar' => 'fox', 'access' => '{}', 'created_at' => Db::now(), 'updated_at' => Db::now()]);
}
Db::pdo()->commit();
$all = atOnce(array_map($new, range(1, 8)), static function (Person $p) use ($big): CurlHandle {
    $a = clone $big;
    $a->person = $p;
    return $a->handle('POST', 'profiles', ['name' => 'Late', 'avatar' => 'fox']);
});
$status = array_count_values(array_map(static fn(Person $p): int => $p->status, $all));
ksort($status);
same([201 => 3, 409 => 5], $status, '47 are there and 8 more come at once: 3 get in');
same(50, $rows('players', 'customer_id = ?', [$crowd]), 'never more than 50');
if (class_exists(V1\Plans::class)) {
    $plan = (string) Db::value("SELECT config FROM plans WHERE code = 'free'");
    Db::run("UPDATE plans SET config = ? WHERE code = 'free'", ['{"price":0,"players":2,"devices":0}']);
    $x = $tv->ask('POST', 'profiles', ['name' => 'Third', 'avatar' => 'fox']);
    same([409, 'too_many_players', 2], [$x['status'], $x['error'] ?? '', $x['most'] ?? null], 'a plan with two players');
    Db::run("UPDATE plans SET config = ? WHERE code = 'free'", [$plan]);
}
