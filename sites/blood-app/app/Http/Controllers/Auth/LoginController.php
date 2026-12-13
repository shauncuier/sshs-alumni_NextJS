<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Mail\JoinLinkMail;
use App\Models\User;
use App\Services\JoinLinks;
use App\Services\LoginLinks;
use App\Services\Otp;
use App\Support\AuthLog;
use App\Support\Blood;
use App\Support\Client;
use App\Support\LegacyLinks;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Sign in two ways, cheapest first: a one-time email link (free), or an SMS code.
 * Ex-Sabujians are already on the list (members:sync copies them with their email and
 * phone), so either way signs them in as members. The main site's passwords are not
 * available here: its standby copy deliberately holds none.
 * Every step is written to the auth log (App\Support\AuthLog).
 */
class LoginController extends Controller
{
    public function show(Request $request): Response|RedirectResponse
    {
        if ($request->user()) {
            return redirect()->intended(route('me'));
        }

        $codeSentTo = self::codeSentTo($request);
        $errors = $request->session()->get('errors');
        // Open the tab the person was using: a form that failed, a code just sent, or the asked mode.
        $mode = match (true) {
            (bool) $errors?->has('email') => 'email',
            (bool) $errors?->hasAny(['phone', 'code']), $codeSentTo !== null => 'phone',
            default => $request->query('mode') === 'phone' ? 'phone' : 'email',
        };

        return Inertia::render('auth/login', ['codeSentTo' => $codeSentTo, 'mode' => $mode]);
    }

    /** The number a code went to in the last 10 minutes, while that code can still be used. */
    public static function codeSentTo(Request $request): ?string
    {
        $at = (int) $request->session()->get('otp_at', 0);

        return $at > now()->subMinutes(10)->timestamp ? $request->session()->get('otp_phone') : null;
    }

    public function sendCode(Request $request, Otp $otp): RedirectResponse
    {
        $phone = $this->phone($request);
        $error = $otp->send($phone, Client::ipHash($request));
        if ($error) {
            AuthLog::event('code.refused', ['phone' => $phone, 'reason' => $error['error']]);
            throw ValidationException::withMessages(['phone' => $error['error'] === 'wait'
                ? "একটু অপেক্ষা করুন: {$error['seconds']} সেকেন্ড পর আবার চাইতে পারবেন। / Wait {$error['seconds']} seconds before asking again."
                : 'অনেকবার কোড চাওয়া হয়েছে। পরে চেষ্টা করুন বা ইমেইল লিংক নিন। / Too many codes. Try later or use an email link.']);
        }
        $request->session()->put(['otp_phone' => $phone, 'otp_at' => now()->timestamp]);
        AuthLog::event('code.sent', ['phone' => $phone, 'known' => User::where('phone', $phone)->exists()]);

        return back()->with('success', 'কোড পাঠানো হয়েছে / Code sent');
    }

    public function verifyCode(Request $request, Otp $otp): RedirectResponse
    {
        $phone = $this->phone($request);
        $request->validate(['code' => ['required', 'string', 'max:10']]);
        if (! $otp->verify($phone, (string) $request->input('code'))) {
            AuthLog::event('code.wrong', ['phone' => $phone, 'digits' => strlen(preg_replace('/\D/', '', (string) $request->input('code')))]);
            throw ValidationException::withMessages(['code' => 'কোড মেলেনি বা মেয়াদ শেষ। / Wrong or expired code.']);
        }
        $request->session()->forget(['otp_phone', 'otp_at']);

        $user = User::where('phone', $phone)->first();
        if (! $user) {
            // New number: confirmed, now fill in the donor form.
            $request->session()->put('verified_phone', ['phone' => $phone, 'at' => now()->timestamp]);
            AuthLog::event('code.ok', ['phone' => $phone, 'result' => 'new number, to join form']);

            return redirect()->route('join');
        }
        $user->forceFill(['phone_verified_at' => $user->phone_verified_at ?? now()])->save();
        Auth::login($user, remember: true);
        $request->session()->regenerate();
        AuthLog::event('code.ok', ['phone' => $phone, 'result' => 'signed in', 'as' => $user->source]);

        return redirect()->intended(route('me'));
    }

    /**
     * An email, or a mobile number whose account has an email: a known person gets a sign-in
     * link, a new email gets a link that opens the donor form.
     */
    public function sendLink(Request $request, LoginLinks $links, JoinLinks $joins): RedirectResponse
    {
        $data = $request->validate(['email' => ['required', 'string', 'max:190']]);
        $login = strtolower(trim($data['email']));
        $byPhone = ! str_contains($login, '@');
        if ($byPhone) {
            $phone = Blood::normalizePhone($login);
            if (! $phone) {
                AuthLog::event('link.bad_input', ['login' => $login]);
                throw ValidationException::withMessages(['email' => 'সঠিক ইমেইল বা ০১ দিয়ে শুরু মোবাইল নম্বর দিন। / Enter an email or a mobile number.']);
            }
            $user = User::where('phone', $phone)->first();
            if (! $user?->email) {
                AuthLog::event('link.no_email_for_phone', ['phone' => $phone, 'known' => (bool) $user]);
                throw ValidationException::withMessages(['email' => 'এই নম্বরের সাথে কোনো ইমেইল নেই। ইমেইল দিন বা “ফোন কোড” নিন। / No email is linked to this number: enter your email or use an SMS code.']);
            }
            $email = $user->email;
        } else {
            $request->validate(['email' => ['email']]);
            $email = $login;
            $user = User::where('email', $email)->first();
        }

        $keys = ['link-ip:'.Client::ipHash($request) => 5, 'link-email:'.hash('sha256', $email) => 3];
        foreach ($keys as $key => $max) {
            if (RateLimiter::tooManyAttempts($key, $max)) {
                AuthLog::event('link.rate_limited', ['email' => $email, 'by' => $byPhone ? 'phone' : 'email']);
                throw ValidationException::withMessages(['email' => 'অনেকবার চাওয়া হয়েছে, পরে চেষ্টা করুন। / Too many requests, try later.']);
            }
        }
        foreach (array_keys($keys) as $key) {
            RateLimiter::hit($key, 3600);
        }

        try {
            if ($user) {
                $links->send($user, $request->session()->get('url.intended'));
            } else {
                // Not on the list yet: a link that confirms the address and opens the donor form.
                Mail::to($email)->send(new JoinLinkMail($joins->create($email)));
            }
        } catch (\Throwable $e) {
            report($e);
            AuthLog::event('link.mail_failed', ['email' => $email, 'error' => mb_substr($e->getMessage(), 0, 200)]);
            throw ValidationException::withMessages(['email' => 'ইমেইল পাঠানো গেল না। একটু পরে আবার চেষ্টা করুন বা “ফোন কোড” নিন। / The email could not be sent. Try again soon or use an SMS code.']);
        }
        AuthLog::event('link.sent', ['email' => $email, 'by' => $byPhone ? 'phone' : 'email', 'kind' => $user ? 'sign-in' : 'join', 'as' => $user?->source]);

        // A number shows where the link went (masked); an email gets the same answer either way.
        return back()->with('success', $byPhone
            ? 'লিংক পাঠানো হয়েছে '.AuthLog::mask($email).' ঠিকানায়। / A link is on its way to '.AuthLog::mask($email).'.'
            : 'লিংক পাঠানো হয়েছে, ইমেইল দেখুন। / A link is on its way: check your email.');
    }

    public function consumeLink(Request $request, string $token, LoginLinks $links): RedirectResponse
    {
        $link = $links->consume($token);
        if (! $link) {
            AuthLog::event('link.expired', ['kind' => 'sign-in']);

            return redirect()->route('login', ['mode' => 'email'])->with('error', 'লিংকটি পুরনো বা ব্যবহার হয়ে গেছে। নতুন লিংক নিন। / This link is used or expired.');
        }
        $user = $link->user;
        $user->forceFill(['email_verified_at' => $user->email_verified_at ?? now()])->save();
        Auth::login($user, remember: true);
        $request->session()->regenerate();
        AuthLog::event('link.ok', ['kind' => 'sign-in', 'email' => $user->email, 'as' => $user->source]);

        return redirect($link->redirect && str_starts_with($link->redirect, url('/')) ? $link->redirect : route('me'));
    }

    /** Links the old app emailed: manage.php?t=... */
    public function legacy(Request $request): RedirectResponse
    {
        $user = LegacyLinks::userFor((string) $request->query('t'));
        if (! $user) {
            return redirect()->route('login')->with('error', 'পুরনো লিংকটি আর কাজ করছে না। আবার সাইন ইন করুন। / This old link no longer works. Sign in again.');
        }
        Auth::login($user, remember: true);
        $request->session()->regenerate();

        return redirect()->route('me');
    }

    public function logout(Request $request): RedirectResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('home');
    }

    private function phone(Request $request): string
    {
        $phone = Blood::normalizePhone((string) $request->input('phone'));
        if (! $phone) {
            throw ValidationException::withMessages(['phone' => 'সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)। / Enter a Bangladesh mobile number.']);
        }

        return $phone;
    }
}
