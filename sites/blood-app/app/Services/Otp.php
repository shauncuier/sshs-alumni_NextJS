<?php

namespace App\Services;

use App\Models\OtpCode;
use Illuminate\Support\Facades\RateLimiter;

/** Six-digit sign-in codes by SMS. */
class Otp
{
    public function __construct(private Sms $sms) {}

    /**
     * Sends a fresh code. Returns null on success, or an error key the page shows
     * ("wait" with seconds, "too_many").
     *
     * @return array{error: string, seconds?: int}|null
     */
    public function send(string $phone, string $ipHash): ?array
    {
        foreach ([["otp-phone-min:$phone", 1, 60], ["otp-phone-hour:$phone", 5, 3600], ["otp-ip:$ipHash", 15, 3600]] as [$key, $max, $decay]) {
            if (RateLimiter::tooManyAttempts($key, $max)) {
                $seconds = RateLimiter::availableIn($key);

                return $decay === 60 ? ['error' => 'wait', 'seconds' => $seconds] : ['error' => 'too_many', 'seconds' => $seconds];
            }
        }
        foreach ([["otp-phone-min:$phone", 60], ["otp-phone-hour:$phone", 3600], ["otp-ip:$ipHash", 3600]] as [$key, $decay]) {
            RateLimiter::hit($key, $decay);
        }

        $length = (int) config('blood.otp.length', 4);
        $code = str_pad((string) random_int(0, 10 ** $length - 1), $length, '0', STR_PAD_LEFT);
        OtpCode::where('phone', $phone)->whereNull('used_at')->update(['used_at' => now()]);
        OtpCode::create([
            'phone' => $phone,
            'code_hash' => $this->hash($phone, $code),
            'expires_at' => now()->addMinutes((int) config('blood.otp.ttl_minutes', 10)),
            'ip_hash' => $ipHash,
        ]);
        $this->sms->send($phone, SmsText::otp($code), 'otp');

        return null;
    }

    /** True when $code is the live code for $phone; each wrong try counts, five end the code. */
    public function verify(string $phone, string $code): bool
    {
        $otp = OtpCode::where('phone', $phone)->whereNull('used_at')->where('expires_at', '>', now())->latest('id')->first();
        if (! $otp || $otp->attempts >= (int) config('blood.otp.max_attempts', 5)) {
            return false;
        }
        if (! hash_equals($otp->code_hash, $this->hash($phone, preg_replace('/\D/', '', $code) ?? ''))) {
            $otp->increment('attempts');

            return false;
        }
        $otp->update(['used_at' => now()]);

        return true;
    }

    private function hash(string $phone, string $code): string
    {
        return hash_hmac('sha256', $phone.':'.$code, (string) config('app.key'));
    }
}
