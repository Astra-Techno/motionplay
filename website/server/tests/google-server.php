<?php
/**
 * A Google that only pretends, for tests/run.php: php -S 127.0.0.1:PORT google-server.php
 * The folder in GOOGLE_FOLDER holds its keys (key.pem), what it publishes (certs.json) and the codes that it gave out.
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
http_response_code(404);
