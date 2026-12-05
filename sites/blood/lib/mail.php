<?php
declare(strict_types=1);

/**
 * Minimal SMTP sender (implicit TLS, AUTH LOGIN) for plain-text UTF-8 mail.
 * mode "smtp" sends through config()['mail']; mode "log" appends to private/mail.log (local dev).
 */
final class Mailer
{
    /** @var resource|null */
    private $sock = null;
    private array $cfg;

    public function __construct()
    {
        $this->cfg = config()['mail'];
    }

    public function __destruct()
    {
        $this->close();
    }

    /** Sends one message; returns false (and logs) on failure instead of throwing. */
    public function send(string $to, string $subject, string $body): bool
    {
        if (!filter_var($to, FILTER_VALIDATE_EMAIL)) {
            return false;
        }
        $message = $this->build($to, $subject, $body);

        if (($this->cfg['mode'] ?? 'smtp') === 'log') {
            $log = dirname(__DIR__) . '/private/mail.log';
            $decoded = "To: $to\nSubject: $subject\n\n$body\n";
            return file_put_contents($log, "=====\n" . $decoded, FILE_APPEND | LOCK_EX) !== false;
        }

        try {
            $this->open();
            $this->cmd('MAIL FROM:<' . $this->cfg['from'] . '>', [250]);
            $this->cmd('RCPT TO:<' . $to . '>', [250, 251]);
            $this->cmd('DATA', [354]);
            $this->cmd($message . "\r\n.", [250]);
            return true;
        } catch (Throwable $e) {
            error_log('blood mail to ' . $to . ' failed: ' . $e->getMessage());
            $this->close();
            return false;
        }
    }

    public function close(): void
    {
        if ($this->sock) {
            @fwrite($this->sock, "QUIT\r\n");
            @fclose($this->sock);
        }
        $this->sock = null;
    }

    private function build(string $to, string $subject, string $body): string
    {
        $fromName = '=?UTF-8?B?' . base64_encode($this->cfg['from_name']) . '?=';
        $domain = substr(strrchr($this->cfg['from'], '@') ?: '@localhost', 1);
        $headers = [
            'Date: ' . date('r'),
            'From: ' . $fromName . ' <' . $this->cfg['from'] . '>',
            'To: <' . $to . '>',
            'Subject: =?UTF-8?B?' . base64_encode($subject) . '?=',
            'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . $domain . '>',
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
            'Auto-Submitted: auto-generated',
        ];
        $text = str_replace(["\r\n", "\r"], "\n", $body);
        $text = str_replace("\n", "\r\n", $text);
        return implode("\r\n", $headers) . "\r\n\r\n" . rtrim(chunk_split(base64_encode($text), 76, "\r\n"));
    }

    private function open(): void
    {
        if ($this->sock) {
            $this->cmd('RSET', [250]);
            return;
        }
        $ctx = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true]]);
        $sock = @stream_socket_client(
            'ssl://' . $this->cfg['host'] . ':' . ($this->cfg['port'] ?? 465),
            $errno,
            $errstr,
            15,
            STREAM_CLIENT_CONNECT,
            $ctx
        );
        if (!$sock) {
            throw new RuntimeException("connect: $errstr ($errno)");
        }
        stream_set_timeout($sock, 20);
        $this->sock = $sock;
        $this->read([220]);
        $this->cmd('EHLO ' . (gethostname() ?: 'localhost'), [250]);
        $this->cmd('AUTH LOGIN', [334]);
        $this->cmd(base64_encode($this->cfg['user']), [334]);
        $this->cmd(base64_encode($this->cfg['pass']), [235]);
    }

    private function cmd(string $line, array $expect): string
    {
        fwrite($this->sock, $line . "\r\n");
        return $this->read($expect);
    }

    private function read(array $expect): string
    {
        $all = '';
        while (($line = fgets($this->sock, 1024)) !== false) {
            $all .= $line;
            if (strlen($line) < 4 || $line[3] !== '-') {
                break;
            }
        }
        $code = (int) substr($all, 0, 3);
        if (!in_array($code, $expect, true)) {
            throw new RuntimeException('SMTP ' . trim($all));
        }
        return $all;
    }
}

/** Footer for every donor email. */
function donor_mail_footer(string $manageUrl): string
{
    return "\n\n---\n"
        . "আপনার তথ্য বদলাতে, বিরতি নিতে বা তালিকা থেকে নাম মুছতে:\n"
        . "To update your details, pause or leave the list:\n"
        . $manageUrl . "\n\n"
        . "প্রাক্তন সবুজিয়ান পরিষদ · https://blood.exsabujian.org";
}
