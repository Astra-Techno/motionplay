<?php
/**
 * The IDs and codes for the dashboard's search page. Needs no database:
 *   php website/server/tests/seo-ids.php
 * All codes here are made up.
 */
declare(strict_types=1);

require __DIR__ . '/../app/boot.php';

use Site\{Refused, Settings};
use Site\Seo\Ids;

restore_error_handler();
$bad = 0;
$good = 0;
$check = static function (bool $is, string $what) use (&$bad, &$good): void {
    $is ? $good++ : $bad++;
    if (!$is) {
        echo "NOT OK  $what\n";
    }
};
$google = str_repeat('Test_code-0', 4);
$bing = str_repeat('0123ABCD', 4);

foreach ([
    ['ga4', '', ''], ['ga4', null, ''], ['ga4', 'G-TEST000000', 'G-TEST000000'], ['ga4', "  g-test000000\n", 'G-TEST000000'],
    ['gtm', '', ''], ['gtm', 'GTM-TEST000', 'GTM-TEST000'], ['gtm', 'gtm-test0000', 'GTM-TEST0000'],
    ['google', '', ''], ['google', $google, $google], ['google', " $google ", $google],
    ['google', "<meta name=\"google-site-verification\" content=\"$google\" />", $google],
    ['google', "google-site-verification=$google", $google],
    ['bing', '', ''], ['bing', $bing, $bing], ['bing', strtolower($bing), strtolower($bing)],
    ['bing', "<meta name=\"msvalidate.01\" content=\"$bing\" />", $bing],
] as [$kind, $typed, $want]) {
    try {
        $got = Ids::$kind($typed);
    } catch (Refused $e) {
        $got = 'refused: ' . $e->getMessage();
    }
    $check($got === $want, "$kind takes " . json_encode($typed) . ", gave $got");
}
foreach ([
    ['ga4', 'TEST000000'], ['ga4', 'G-TEST'], ['ga4', 'G-TEST0000000'], ['ga4', 'UA-00000-1'], ['ga4', 'GTM-TEST000'], ['ga4', 'AW-0000000000'],
    ['ga4', "G-TEST000000');alert(1)//"], ['ga4', 'G-TEST00000<'], ['ga4', 'G-TEST000000 G-TEST000001'],
    ['gtm', 'G-TEST000000'], ['gtm', 'GTM-'], ['gtm', 'GTM-TEST 000'], ['gtm', 'GTM-TEST000&l=x'],
    ['google', 'short'], ['google', "$google\" onload=\"x"], ['google', "<meta name=\"msvalidate.01\" content=\"$bing\" />"],
    ['google', '<script src="https://example.com/a.js"></script>'],
    ['bing', $google], ['bing', substr($bing, 1)], ['bing', "<meta name=\"google-site-verification\" content=\"$google\" />"],
] as [$kind, $typed]) {
    try {
        $got = Ids::$kind($typed);
        $check(false, "$kind refuses " . json_encode($typed) . ", gave $got");
    } catch (Refused $e) {
        $check($e->status === 422 && $e->getMessage() !== '', "$kind refuses with 422");
    }
}

// The settings: off from the start, and among those that the website hears of. The table is filled in here by hand.
$class = new ReflectionClass(Settings::class);
$start = $class->getMethod('start')->invoke(null);
$check($start['analytics'] === ['ga4' => '', 'gtm' => ''], 'visitor statistics are off from the start');
$given = new ReflectionProperty(Settings::class, 'all');
$config = tempnam(sys_get_temp_dir(), 'seo');
file_put_contents($config, '<?php return ' . var_export(['secret' => bin2hex(random_bytes(32)), 'db' => []], true) . ';');
putenv("SITE_CONFIG=$config");
$given->setValue(null, $start);
$check(!isset(Settings::forTheWebsite()->analytics), 'without an ID the website hears nothing of it');
$start['analytics']['ga4'] = 'G-TEST000000';
$given->setValue(null, $start);
$check(Settings::forTheWebsite()->analytics === ['ga4' => 'G-TEST000000'], 'the website hears the ID that is set');

unlink($config);
echo $bad ? "$bad of " . ($bad + $good) . " are wrong\n" : "All $good are right\n";
exit($bad ? 1 : 0);
