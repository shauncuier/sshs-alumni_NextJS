<?php

namespace App\Services;

use App\Models\Setting;
use App\Models\SmsLog;
use App\Support\Blood;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Text messages through BulkSMSBD (the gateway the main site uses).
 * blood.sms.mode: "live" sends, "log" writes to the sms log channel, "off" sends nothing.
 * Every number is written to sms_logs; a daily cap stops runaway sends (OTP codes are exempt).
 */
class Sms
{
    /** Plain ASCII keeps a text in GSM-7: 160 characters a part instead of 70. */
    public static function ascii(string $s): string
    {
        $s = Blood::asciiDigits($s);
        $s = strtr($s, ['−' => '-', '–' => '-', '—' => '-', '’' => "'", '‘' => "'", '“' => '"', '”' => '"']);
        $s = preg_replace('/[^\x20-\x7E]/u', '', $s) ?? '';

        return trim(preg_replace('/\s+/', ' ', $s) ?? '');
    }

    public static function parts(string $message): int
    {
        $len = strlen($message);

        return $len <= 160 ? 1 : (int) ceil($len / 153);
    }

    /** Texts sent (or logged) today, for the daily cap. */
    public static function sentToday(): int
    {
        return (int) SmsLog::whereIn('status', ['sent', 'logged'])->where('purpose', '!=', 'otp')
            ->where('created_at', '>=', now()->startOfDay())->sum('parts');
    }

    public static function remainingToday(): int
    {
        return max(0, Setting::int('sms_daily_cap') - self::sentToday());
    }

    /**
     * Sends one text to one or more Bangladesh mobiles (01XXXXXXXXX).
     *
     * @param  string|list<string>  $numbers
     * @return int how many numbers it went to
     */
    public function send(string|array $numbers, string $message, string $purpose): int
    {
        $to = [];
        foreach ((array) $numbers as $n) {
            $p = Blood::normalizePhone($n);
            if ($p !== null) {
                $to[$p] = true;
            }
        }
        $to = array_keys($to);
        if (! $to) {
            return 0;
        }

        $parts = self::parts($message);
        if ($purpose !== 'otp' && self::remainingToday() < $parts * count($to)) {
            $this->log($to, $purpose, $parts, 'skipped', 'daily cap reached');
            Log::warning('blood sms: daily cap reached, skipped '.count($to).' texts ('.$purpose.')');

            return 0;
        }

        $mode = config('blood.sms.mode', 'log');
        $key = (string) config('blood.sms.api_key');
        if ($mode === 'off' || ($mode === 'live' && $key === '')) {
            $this->log($to, $purpose, $parts, 'skipped', 'sms '.$mode);

            return 0;
        }

        if ($mode !== 'live') {
            Log::build(['driver' => 'single', 'path' => storage_path('logs/sms.log')])
                ->info("To: ".implode(',', $to)." [$purpose]\n".$message);
            $this->log($to, $purpose, $parts, 'logged');

            return count($to);
        }

        try {
            $res = Http::asForm()->acceptJson()->connectTimeout(10)->timeout(20)
                ->post((string) config('blood.sms.api_url'), [
                    'api_key' => $key,
                    'senderid' => config('blood.sms.sender_id'),
                    'number' => implode(',', array_map(fn ($p) => '88'.$p, $to)),
                    'message' => $message,
                ]);
            $code = (int) ($res->json('response_code') ?? 0);
            if ($code === 202) {
                $this->log($to, $purpose, $parts, 'sent');

                return count($to);
            }
            $this->log($to, $purpose, $parts, 'failed', substr($res->body(), 0, 300));
        } catch (Throwable $e) {
            $this->log($to, $purpose, $parts, 'failed', substr($e->getMessage(), 0, 300));
        }
        Log::error('blood sms failed ('.$purpose.')');

        return 0;
    }

    /** @param list<string> $to */
    private function log(array $to, string $purpose, int $parts, string $status, ?string $response = null): void
    {
        $now = now();
        SmsLog::insert(array_map(fn ($p) => [
            'to' => $p, 'purpose' => $purpose, 'parts' => $parts, 'status' => $status,
            'response' => $response, 'created_at' => $now, 'updated_at' => $now,
        ], $to));
    }
}
