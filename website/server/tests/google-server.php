<?php
/**
 * A Google that only pretends, for tests/run.php and tests/accounts: php -S 127.0.0.1:PORT google-server.php
 * The folder in GOOGLE_FOLDER holds what it publishes (google-certs.json) and the codes that it gave out. With its
 * private key there too (google-key.pem) it also has a page where somebody in a browser chooses who they are.
 */
declare(strict_types=1);

$folder = (string) getenv('GOOGLE_FOLDER');
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
header('Content-Type: application/json');
if ($path === '/certs') {
    file_put_contents("$folder/google-asked", '.', FILE_APPEND);
    header('Cache-Control: public, max-age=3600, must-revalidate');
    readfile("$folder/google-certs.json");
    return;
}
if ($path === '/token' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $file = "$folder/google-code-" . preg_replace('/\W/', '', $_POST['code'] ?? '');
    $is = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;
    $challenge = rtrim(strtr(base64_encode(hash('sha256', $_POST['code_verifier'] ?? '', true)), '+/', '-_'), '=');
    if ($is === null || $challenge !== $is['code_challenge'] || ($_POST['client_id'] ?? '') !== $is['client_id'] || ($_POST['client_secret'] ?? '') !== 'web secret'
        || ($_POST['redirect_uri'] ?? '') !== $is['redirect_uri'] || ($_POST['grant_type'] ?? '') !== 'authorization_code') {
        http_response_code(400);
        echo '{"error":"invalid_grant"}';
        return;
    }
    unlink($file);
    echo json_encode(['access_token' => 'not used', 'id_token' => $is['id_token'], 'token_type' => 'Bearer']);
    return;
}
if ($path === '/auth' && is_file("$folder/google-key.pem")) {
    $q = static fn(string $k): string => is_string($_GET[$k] ?? null) ? $_GET[$k] : '';
    $back = static function (array $with) use ($q): void {
        http_response_code(302);
        header('Location: ' . $q('redirect_uri') . '?' . http_build_query($with + ['state' => $q('state')]));
    };
    if ($q('cancel') !== '') {
        $back(['error' => 'access_denied']);
        return;
    }
    if ($q('email') !== '') {
        $b64 = static fn(string $s): string => rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
        $text = $b64('{"alg":"RS256","kid":"key-1","typ":"JWT"}') . '.' . $b64((string) json_encode([
            'iss' => 'https://accounts.google.com', 'aud' => $q('client_id'), 'azp' => $q('client_id'), 'nonce' => $q('nonce'),
            // The same address is always the same person.
            'sub' => (string) hexdec(substr(hash('sha256', $q('email')), 0, 12)), 'email' => $q('email'), 'email_verified' => true,
            'name' => $q('name'), 'iat' => time(), 'exp' => time() + 3600,
        ]));
        openssl_sign($text, $signature, (string) file_get_contents("$folder/google-key.pem"), OPENSSL_ALGO_SHA256);
        $code = bin2hex(random_bytes(8));
        file_put_contents("$folder/google-code-$code", json_encode([
            'code_challenge' => $q('code_challenge'), 'client_id' => $q('client_id'), 'redirect_uri' => $q('redirect_uri'), 'id_token' => "$text." . $b64($signature),
        ]));
        $back(['code' => $code]);
        return;
    }
    header('Content-Type: text/html; charset=utf-8');
    $kept = '';
    foreach ($_GET as $k => $v) {
        $kept .= '<input type="hidden" name="' . htmlspecialchars((string) $k) . '" value="' . htmlspecialchars(is_string($v) ? $v : '') . '">';
    }
    // In no way like Google's own page: nobody should ever take a picture of it for the real one.
    echo '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Pretended sign-in page (test)</title>',
        '<body style="font:18px/1.5 monospace;margin:2em;max-width:34em"><h1 style="font-size:1.3em">Not Google: a page that only pretends, for tests</h1>',
        "<form>$kept<p><label>Address<br><input name=\"email\" type=\"email\" required style=\"font:inherit;width:100%\"></label></p>",
        '<p><label>Name<br><input name="name" value="Test Person" style="font:inherit;width:100%"></label></p>',
        "<p><button id=\"go\" style=\"font:inherit\">Go on</button></p></form><form>$kept<button id=\"stop\" name=\"cancel\" value=\"1\" style=\"font:inherit\">Cancel</button></form></body></html>";
    return;
}
http_response_code(404);
