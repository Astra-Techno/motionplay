<?php
// A mail server that only pretends: keeps what it gets in a file. For tests/run.php.
//   php mail-server.php PORT FILE       a recipient that starts with "refuse" is refused
[$me, $port, $file] = $argv;
$server = stream_socket_server("tcp://127.0.0.1:$port") ?: exit(1);
while ($c = @stream_socket_accept($server, -1)) {
    $say = static fn(string $s) => fwrite($c, "$s\r\n");
    $say('220 test');
    $mail = ['to' => '', 'user' => '', 'data' => ''];
    while (($l = fgets($c)) !== false) {
        $l = rtrim($l, "\r\n");
        if (str_starts_with($l, 'EHLO')) {
            fwrite($c, "250-test\r\n250 AUTH LOGIN\r\n");
        } elseif ($l === 'AUTH LOGIN') {
            $say('334 VXNlcm5hbWU6');
            $mail['user'] = base64_decode(rtrim(fgets($c)));
            $say('334 UGFzc3dvcmQ6');
            $say(base64_decode(rtrim(fgets($c))) === 'right' ? '235 ok' : '535 no');
        } elseif (str_starts_with($l, 'RCPT TO')) {
            $mail['to'] = trim(substr($l, 8), '<>');
            $say(str_starts_with($mail['to'], 'refuse') ? '550 no such person' : '250 ok');
        } elseif ($l === 'DATA') {
            $say('354 go on');
            while (($d = fgets($c)) !== false && $d !== ".\r\n") {
                $mail['data'] .= $d;
            }
            file_put_contents($file, json_encode($mail) . "\n", FILE_APPEND);
            $say('250 kept');
        } elseif ($l === 'QUIT') {
            $say('221 bye');
            break;
        } else {
            $say('250 ok');
        }
    }
    fclose($c);
}
