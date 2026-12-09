<?php

namespace App\Services;

use App\Mail\LoginLinkMail;
use App\Models\LoginLink;
use App\Models\User;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

/** One-time sign-in links by email: the free fallback to SMS codes. */
class LoginLinks
{
    public function create(User $user, ?string $redirect = null, int $minutes = 30): string
    {
        $token = Str::random(48);
        LoginLink::create([
            'user_id' => $user->id,
            'token_hash' => hash('sha256', $token),
            'redirect' => $redirect,
            'expires_at' => now()->addMinutes($minutes),
        ]);

        return route('login.link', ['token' => $token]);
    }

    public function send(User $user, ?string $redirect = null): void
    {
        if (! $user->email) {
            return;
        }
        Mail::to($user->email)->send(new LoginLinkMail($user, $this->create($user, $redirect)));
    }

    /** The user for a link that is unused and in date, marking it used. */
    public function consume(string $token): ?LoginLink
    {
        $link = LoginLink::where('token_hash', hash('sha256', $token))->whereNull('used_at')->where('expires_at', '>', now())->first();
        $link?->update(['used_at' => now()]);

        return $link;
    }
}
