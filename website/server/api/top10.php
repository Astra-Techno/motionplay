<?php
/**
 * The weekly top 10 of the website. PHP 8 and MySQL (or SQLite to try it), nothing to install.
 *
 *   GET  top10.php?week=3&how=moves             the ten best: [{"name":"Kavi","points":31}, ...]
 *   POST {"week":3,"how":"moves","name":"Kavi","points":31}   the same list, with the new score
 *
 * Kept: a nickname, the points, the week and the time. No address, no e-mail, no camera picture.
 * Against flooding, a one-way code of the sender's address is kept for one hour.
 */
declare(strict_types=1);

const HOUR = 3600;
const PER_HOUR = 20;
/** No round can bring more than this; the page works out the exact number. */
const MOST = 160;

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function stop(int $code, string $why): never
{
    http_response_code($code);
    echo json_encode(['error' => $why]);
    exit();
}

/** Outside the public folder: see server/README.md. */
$file = getenv('SITE_CONFIG') ?: dirname(__DIR__, 2) . '/site-config.php';
if (!is_file($file)) {
    stop(503, 'not set up');
}
/** @var array{dsn:string,user?:string,password?:string,secret:string,blocked?:list<string>} $config */
$config = require $file;

try {
    $db = new PDO($config['dsn'], $config['user'] ?? null, $config['password'] ?? null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
} catch (PDOException) {
    stop(503, 'no database');
}

/** Weeks since Monday, 28 December 2026, as in src/lib/week.ts. */
$thisWeek = max(0, intdiv(time() - gmmktime(0, 0, 0, 12, 28, 2026), 7 * 24 * HOUR));

function top(PDO $db, int $week, string $how): void
{
    // One place for each nickname: its best round.
    $q = $db->prepare(
        'SELECT name, MAX(points) AS points FROM top10 WHERE week = ? AND how = ?
         GROUP BY name ORDER BY points DESC, MIN(made_at) ASC LIMIT 10'
    );
    $q->execute([$week, $how]);
    echo json_encode(
        array_map(fn(array $r) => ['name' => $r['name'], 'points' => (int) $r['points']], $q->fetchAll()),
        JSON_UNESCAPED_UNICODE
    );
    exit();
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'GET') {
    $week = filter_input(INPUT_GET, 'week', FILTER_VALIDATE_INT);
    $how = $_GET['how'] ?? '';
    if (!is_int($week) || $week < 0 || $week > $thisWeek || !in_array($how, ['moves', 'taps'], true)) {
        stop(400, 'week or how');
    }
    top($db, $week, $how);
}
if ($method !== 'POST') {
    stop(405, 'GET or POST');
}

// Only pages of this very site: a form elsewhere cannot send JSON without the browser asking.
if (!str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')) {
    stop(415, 'JSON please');
}
$body = json_decode((string) file_get_contents('php://input', length: 2000), true);
if (!is_array($body)) {
    stop(400, 'not JSON');
}
$week = $body['week'] ?? null;
$how = $body['how'] ?? null;
$points = $body['points'] ?? null;
$name = is_string($body['name'] ?? null) ? $body['name'] : '';
$name = trim((string) preg_replace(['/[^\p{L}\p{M}\p{N} _.-]/u', '/\d{5,}/', '/\s+/u'], ['', '', ' '], $name));
$name = mb_substr($name, 0, 12);
// The last week counts for some minutes more, for a round that was already running.
$open = $week === $thisWeek
    || ($week === $thisWeek - 1 && (time() - gmmktime(0, 0, 0, 12, 28, 2026)) % (7 * 24 * HOUR) < 300);
if (!$open || !in_array($how, ['moves', 'taps'], true) || !is_int($points) || $points < 1 || $points > MOST || $name === '') {
    stop(400, 'week, how, name or points');
}
foreach ($config['blocked'] ?? [] as $word) {
    if ($word !== '' && mb_stripos($name, $word) !== false) {
        stop(422, 'another name, please');
    }
}

$from = hash_hmac('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . gmdate('YmdH'), $config['secret']);
$db->prepare('DELETE FROM top10_sent WHERE sent_at < ?')->execute([time() - HOUR]);
$q = $db->prepare('SELECT COUNT(*) FROM top10_sent WHERE sender = ?');
$q->execute([$from]);
if ((int) $q->fetchColumn() >= PER_HOUR) {
    stop(429, 'later, please');
}
$db->prepare('INSERT INTO top10_sent (sender, sent_at) VALUES (?, ?)')->execute([$from, time()]);
$db->prepare('INSERT INTO top10 (week, how, name, points, made_at) VALUES (?, ?, ?, ?, ?)')
    ->execute([$week, $how, $name, $points, time()]);
top($db, $week, $how);
