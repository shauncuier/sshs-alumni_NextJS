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
}
