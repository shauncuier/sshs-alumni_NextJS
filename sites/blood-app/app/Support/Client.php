<?php

namespace App\Support;

use Illuminate\Http\Request;

final class Client
{
    /** Salted hash of the visitor's IP: enough for rate limits, never the address itself. */
    public static function ipHash(Request $request): string
    {
        $ip = $request->header('CF-Connecting-IP') ?: $request->ip();

        return hash_hmac('sha256', (string) $ip, (string) config('app.key'));
    }

    /** "Android · Chrome", "iPhone · Safari", "Windows · Edge": enough to tell devices apart in the log. */
    public static function device(Request $request): ?string
    {
        $ua = (string) $request->userAgent();
        if ($ua === '') {
            return null;
        }
        $os = match (true) {
            str_contains($ua, 'Android') => 'Android',
            str_contains($ua, 'iPhone') => 'iPhone',
            str_contains($ua, 'iPad') => 'iPad',
            str_contains($ua, 'Windows') => 'Windows',
            str_contains($ua, 'Mac OS') => 'Mac',
            str_contains($ua, 'CrOS') => 'ChromeOS',
            str_contains($ua, 'Linux') => 'Linux',
            default => 'Other',
        };
        $browser = match (true) {
            str_contains($ua, 'FBAN') || str_contains($ua, 'FBAV') => 'Facebook app',
            str_contains($ua, 'SamsungBrowser') => 'Samsung Internet',
            str_contains($ua, 'OPR/') || str_contains($ua, 'Opera') => 'Opera',
            str_contains($ua, 'Edg/') => 'Edge',
            str_contains($ua, 'Firefox/') || str_contains($ua, 'FxiOS') => 'Firefox',
            str_contains($ua, 'Chrome/') || str_contains($ua, 'CriOS') => 'Chrome',
            str_contains($ua, 'Safari/') => 'Safari',
            str_contains($ua, 'Symfony') || str_contains($ua, 'curl') => 'Script',
            default => 'Other',
        };

        return $os.' · '.$browser;
    }
}
