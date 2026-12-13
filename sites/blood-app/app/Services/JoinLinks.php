<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/**
 * One-time links that confirm a new email address and open the donor form. A short random
 * token like the sign-in links: nothing encoded in the URL that a mail app could mangle.
 */
class JoinLinks
{
    public const MINUTES = 30;

    public function create(string $email): string
    {
        $token = Str::random(48);
        Cache::put($this->key($token), $email, now()->addMinutes(self::MINUTES));

        return route('join.email', ['token' => $token]);
    }

    /** The email for an unused, in-date token; the token then stops working. */
    public function consume(string $token): ?string
    {
        $email = Cache::pull($this->key($token));

        return is_string($email) ? $email : null;
    }

    private function key(string $token): string
    {
        return 'join-link:'.hash('sha256', $token);
    }
}
