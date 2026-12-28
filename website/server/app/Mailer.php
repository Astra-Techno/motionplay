<?php
declare(strict_types=1);

namespace Site;

/** One plain text mail, by the hosting's mail() or by SMTP. */
final class Mailer
{
    public static function send(string $to, string $subject, string $words, bool $answers = false): void
    {
        $from = (string) Config::get('mail.from', '');
        if (!Text::isEmail($from) || !Text::isEmail($to)) {
            throw new MailProblem(Text::isEmail($to) ? '"from" in config.php is no e-mail address' : 'No e-mail address');
        }
        $head = [
            'From' => self::word(Settings::brand()) . " <$from>",
            'Date' => gmdate('r'),
            'Message-ID' => '<' . bin2hex(random_bytes(16)) . strrchr($from, '@') . '>',
            'MIME-Version' => '1.0',
            'Content-Type' => 'text/plain; charset=utf-8',
            'Content-Transfer-Encoding' => 'base64',
            'Auto-Submitted' => 'auto-generated',
        ];
        $reply = (string) Settings::get('contact.email');
        if ($answers && Text::isEmail($reply)) {
            $head['Reply-To'] = "<$reply>";
        }
        $body = rtrim(chunk_split(base64_encode(str_replace("\n", "\r\n", $words)), 76, "\r\n"));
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

    /** Words in a header: never a line end, and other scripts in the way mail wants them. */
    private static function word(string $text): string
    {
        $text = Text::line($text);
        if (preg_match('/^[A-Za-z0-9 .,:_-]*$/', $text)) {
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
