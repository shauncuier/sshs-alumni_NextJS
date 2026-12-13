<?php

namespace App\Support;

use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * One line per sign-in step in storage/logs/auth-YYYY-MM-DD.log (kept 30 days), so a
 * failed sign-in or a broken link can be traced afterwards. Emails and phone numbers are
 * masked; codes, tokens and passwords are never written.
 *
 * Read it on the server: storage/logs/auth-<date>.log
 */
final class AuthLog
{
    private const MASK = ['email', 'phone', 'login', 'to'];

    /** @param array<string, mixed> $context */
    public static function event(string $event, array $context = []): void
    {
        try {
            foreach (self::MASK as $key) {
                if (isset($context[$key]) && is_string($context[$key])) {
                    $context[$key] = self::mask($context[$key]);
                }
            }
            $request = request();
            $context += [
                'user' => $request->user()?->id,
                'device' => Client::device($request),
                'ip' => substr(Client::ipHash($request), 0, 10),
                'path' => '/'.ltrim($request->path(), '/'),
            ];
            Log::channel('auth')->info($event, $context);
        } catch (Throwable) {
            // Logging must never break a sign-in.
        }
    }

    /** "sh***@gmail.com", "018*****634": enough to tell people apart, not to read them. */
    public static function mask(string $value): string
    {
        $value = trim($value);
        if (str_contains($value, '@')) {
            [$name, $domain] = explode('@', $value, 2);

            return mb_substr($name, 0, 2).'***@'.$domain;
        }
        $digits = preg_replace('/\D/', '', $value);
        if (strlen($digits) >= 7) {
            return substr($digits, 0, 3).str_repeat('*', strlen($digits) - 6).substr($digits, -3);
        }

        return mb_substr($value, 0, 2).'***';
    }
}
