<?php
declare(strict_types=1);

namespace Site;

/** One mail, plain or with a designed version beside it, by the hosting's mail() or by SMTP. */
final class Mailer
{
    public static function send(string $to, string $subject, string $words, bool $answers = false, ?string $html = null): void
    {
        if (Config::get('mail.how') === 'file') {
            self::file($to, $subject, $words, $html);
            return;
        }
        $from = (string) Config::get('mail.from', '');
        if (!Text::isEmail($from) || !Text::isEmail($to)) {
            throw new MailProblem(Text::isEmail($to) ? '"from" in config.php is no e-mail address' : 'No e-mail address');
        }
        $head = [
            'From' => self::word(Config::get('mail.name') ?: Settings::brand()) . " <$from>",
            'Date' => gmdate('r'),
            'Message-ID' => '<' . bin2hex(random_bytes(16)) . strrchr($from, '@') . '>',
            'MIME-Version' => '1.0',
            'Auto-Submitted' => 'auto-generated',
        ];
        $reply = (string) Settings::get('contact.email');
        if ($answers && Text::isEmail($reply)) {
            $head['Reply-To'] = "<$reply>";
        }
        [$type, $body] = [['Content-Type' => 'text/plain; charset=utf-8', 'Content-Transfer-Encoding' => 'base64'], self::packed($words)];
        if ($html !== null) {
            // The last part is the one to show, for programs that can show it.
            $cut = 'part-' . bin2hex(random_bytes(12));
            $type = ['Content-Type' => "multipart/alternative; boundary=\"$cut\""];
            $body = implode("\r\n", [
                "--$cut", 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '', $body,
                "--$cut", 'Content-Type: text/html; charset=utf-8', 'Content-Transfer-Encoding: base64', '', self::packed($html),
                "--$cut--",
            ]);
        }
        $head += $type;
        if (Config::get('mail.how') === 'mail') {
            if (!@mail($to, self::word($subject), $body, $head, '-f' . $from)) {
                throw new MailProblem("The hosting's mail() refused it");
            }
            return;
        }
        $lines = '';
        foreach (['To' => "<$to>", 'Subject' => self::word($subject)] + $head as $name => $value) {
            $lines .= "$name: $value\r\n";
        }
        self::smtp($from, $to, $lines . "\r\n" . $body);
    }

    private static function packed(string $text): string
    {
        return rtrim(chunk_split(base64_encode(str_replace("\n", "\r\n", $text)), 76, "\r\n"));
    }

    /** For working on one's own computer: the mails lie in a folder, to be opened in an editor and a browser. */
    private static function file(string $to, string $subject, string $words, ?string $html): void
    {
        $folder = (string) Config::get('mail.folder', '');
        // Whoever can read the folder can sign in as anybody, so never on a real website.
        if (!Config::get('allow_http') || !is_dir($folder)) {
            throw new MailProblem('Mails into a folder are only for one\'s own computer: allow_http, and mail.folder has to be there', true);
        }
        $name = $folder . '/' . gmdate('Ymd-His') . '-' . bin2hex(random_bytes(4));
        file_put_contents("$name.txt", "To: $to\nSubject: $subject\n\n$words\n");
        if ($html !== null) {
            file_put_contents("$name.html", $html);
        }
    }

    /** Words in a header: never a line end, and other scripts in the way mail wants them. */
    private static function word(string $text): string
    {
        $text = Text::line($text);
        if (preg_match('/^[A-Za-z0-9 ._-]*$/', $text)) {
            return $text;
        }
        // Pieces of at most 75 signs, never cutting through a letter.
        $out = [];
        foreach (mb_str_split($text, 10) as $piece) {
            $out[] = '=?UTF-8?B?' . base64_encode($piece) . '?=';
        }
        return implode("\r\n ", $out);
    }

    private static function smtp(string $from, string $to, string $data): void
    {
        $host = (string) Config::get('mail.smtp.host');
        $port = (int) Config::get('mail.smtp.port', 587);
        $security = Config::get('mail.smtp.security', 'starttls');
        $context = stream_context_create(['ssl' => ['peer_name' => $host, 'verify_peer' => true, 'verify_peer_name' => true]]);
        $line = @stream_socket_client(
            ($security === 'tls' ? 'tls://' : 'tcp://') . "$host:$port",
            $code,
            $why,
            8,
            STREAM_CLIENT_CONNECT,
            $context,
        );
        if ($line === false) {
            throw new MailProblem('No connection to the mail server', true);
        }
        stream_set_timeout($line, 10);
        $say = static function (?string $text, int $want, string $step) use ($line): string {
            if ($text !== null) {
                @fwrite($line, $text . "\r\n");
            }
            $all = '';
            do {
                $got = fgets($line, 1024);
                if ($got === false) {
                    throw new MailProblem("The mail server went silent ($step)", true);
                }
                $all .= $got;
            } while (($got[3] ?? ' ') === '-');
            if ((int) $got !== $want) {
                throw new MailProblem('The mail server said ' . (int) $got . " ($step)", in_array($step, ['hello', 'encryption', 'sign-in', 'sender'], true));
            }
            return $all;
        };
        try {
            $me = 'EHLO ' . (substr((string) strrchr($from, '@'), 1) ?: 'localhost');
            $say(null, 220, 'hello');
            $can = $say($me, 250, 'hello');
            if ($security === 'starttls') {
                $say('STARTTLS', 220, 'encryption');
                if (!@stream_socket_enable_crypto($line, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)) {
                    throw new MailProblem('The mail server could not be reached safely (encryption)', true);
                }
                $can = $say($me, 250, 'hello');
            } elseif ($security !== 'tls' && !in_array($host, ['127.0.0.1', 'localhost'], true)) {
                throw new MailProblem('"security" in config.php must be starttls or tls');
            }
            $user = (string) Config::get('mail.smtp.user', '');
            if ($user !== '') {
                $say('AUTH LOGIN', 334, 'sign-in');
                $say(base64_encode($user), 334, 'sign-in');
                $say(base64_encode((string) Config::get('mail.smtp.password', '')), 235, 'sign-in');
            }
            $say("MAIL FROM:<$from>", 250, 'sender');
            $say("RCPT TO:<$to>", 250, 'recipient');
            $say('DATA', 354, 'text');
            $say(preg_replace('/^\./m', '..', $data) . "\r\n.", 250, 'text');
            @fwrite($line, "QUIT\r\n");
        } finally {
            fclose($line);
        }
    }
}
