<?php
declare(strict_types=1);

/*
 * Text messages through BulkSMSBD, the same gateway the main site uses (lib/bulksmsbd.ts there).
 * config()['sms']['mode']: "live" sends, "log" appends to private/sms.log (local dev), "off" sends nothing.
 */

/** Plain ASCII keeps a text in GSM-7: 160 characters a part instead of 70. */
function sms_ascii(string $s): string
{
    $s = ascii_digits($s);
    $s = strtr($s, ['−' => '-', '–' => '-', '—' => '-', '’' => "'", '‘' => "'", '“' => '"', '”' => '"']);
    $s = preg_replace('/[^\x20-\x7E]/u', '', $s) ?? '';
    return trim(preg_replace('/\s+/', ' ', $s) ?? '');
}

/** Short English request text that fits one SMS part (160 characters). */
function request_sms_text(string $group, int $units, string $hospital, string $districtEn, DateTimeImmutable $neededBy, string $contactName, string $phone): string
{
    $name = mb_substr(sms_ascii($contactName), 0, 20);
    $head = 'ExSabujian Blood: ' . $group . ' needed at ';
    $tail = ', ' . $units . ' bag' . ($units > 1 ? 's' : '') . ' by ' . $neededBy->format('j M')
        . '. Call ' . ($name !== '' ? $name . ' ' : '') . $phone . '. Thank you!';
    $place = sms_ascii($hospital);
    $where = $place !== '' ? $place . ', ' . $districtEn : $districtEn;
    $room = 160 - strlen($head) - strlen($tail);
    if (strlen($where) > $room) {
        $where = $room > 8 ? rtrim(substr($where, 0, $room - 3)) . '...' : $districtEn;
    }
    return substr($head . $where . $tail, 0, 160);
}

/**
 * Sends one text to several Bangladesh mobiles (01XXXXXXXXX). Returns how many numbers it went to.
 */
function send_sms(array $numbers, string $message): int
{
    $cfg = config()['sms'] ?? ['mode' => 'off'];
    $mode = $cfg['mode'] ?? 'off';
    $to = [];
    foreach ($numbers as $n) {
        $p = normalize_phone((string) $n);
        if ($p !== null) {
            $to['88' . $p] = true;
        }
    }
    $to = array_keys($to);
    $key = (string) ($cfg['api_key'] ?? '');
    if (!$to || $mode === 'off' || ($mode === 'live' && ($key === '' || str_starts_with($key, 'PASTE')))) {
        return 0;
    }

    if ($mode === 'log') {
        $line = "=====\nTo: " . implode(',', $to) . "\n" . $message . "\n";
        return file_put_contents(dirname(__DIR__) . '/private/sms.log', $line, FILE_APPEND | LOCK_EX) !== false ? count($to) : 0;
    }

    $ch = curl_init($cfg['api_url'] ?? 'https://bulksmsbd.net/api/smsapi');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => http_build_query([
            'api_key' => $cfg['api_key'],
            'senderid' => $cfg['sender_id'],
            'number' => implode(',', $to),
            'message' => $message,
        ]),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_HTTPHEADER => ['Accept: application/json'],
    ]);
    $raw = curl_exec($ch);
    $err = curl_error($ch);
    curl_close($ch);

    $json = is_string($raw) ? json_decode($raw, true) : null;
    $code = (int) ($json['response_code'] ?? 0);
    if ($code !== 202) {
        error_log('blood sms failed: ' . ($err ?: (is_string($raw) ? substr($raw, 0, 300) : 'no response')));
        return 0;
    }
    return count($to);
}
