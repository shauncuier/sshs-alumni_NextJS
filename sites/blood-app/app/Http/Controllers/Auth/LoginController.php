<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Mail\JoinLinkMail;
use App\Models\User;
use App\Services\LoginLinks;
use App\Services\MemberAuth;
use App\Services\Otp;
use App\Support\Blood;
use App\Support\Client;
use App\Support\LegacyLinks;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

/**
 * Sign in three ways, cheapest first: an Ex-Sabujian's main-site email and password
 * (checked read-only on the member database), a one-time email link, or an SMS code.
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
            (bool) $errors?->has('login') => 'member',
            (bool) $errors?->has('email') => 'email',
            (bool) $errors?->hasAny(['phone', 'code']), $codeSentTo !== null => 'phone',
            default => in_array($request->query('mode'), ['email', 'phone'], true) ? $request->query('mode') : 'member',
        };

        return Inertia::render('auth/login', ['codeSentTo' => $codeSentTo, 'mode' => $mode]);
    }

    /** The number a code went to in the last 10 minutes, while that code can still be used. */
    public static function codeSentTo(Request $request): ?string
    {
        $at = (int) $request->session()->get('otp_at', 0);

        return $at > now()->subMinutes(10)->timestamp ? $request->session()->get('otp_phone') : null;
    }

    /** A main-site account by email or mobile: verified alumni sign in as members, anyone else as a guest. */
    public function password(Request $request, MemberAuth $auth): RedirectResponse
    {
        $data = $request->validate([
            'login' => ['required', 'string', 'max:190'],
            'password' => ['required', 'string', 'max:200'],
        ]);
        $login = strtolower(trim($data['login']));
        if (! str_contains($login, '@')) {
            $login = Blood::normalizePhone($login) ?? throw ValidationException::withMessages(['login' => 'ইমেইল বা ০১ দিয়ে শুরু মোবাইল নম্বর দিন। / Enter your email or mobile number.']);
        }
        $keys = ['pw-ip:'.Client::ipHash($request) => 20, 'pw-login:'.hash('sha256', $login) => 6];
        foreach ($keys as $key => $max) {
            if (RateLimiter::tooManyAttempts($key, $max)) {
                throw ValidationException::withMessages(['login' => 'অনেকবার চেষ্টা হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন বা ইমেইল লিংক নিন। / Too many tries. Wait 15 minutes or use an email link.']);
            }
        }

        try {
            $member = $auth->attempt($login, $data['password']);
        } catch (Throwable $e) {
            report($e);
            throw ValidationException::withMessages(['login' => 'সদস্য তথ্য এখন পাওয়া যাচ্ছে না। ইমেইল লিংক দিয়ে সাইন ইন করুন। / Member sign-in is unavailable right now. Use an email link.']);
        }
        if (! $member) {
            foreach (array_keys($keys) as $key) {
                RateLimiter::hit($key, 900);
            }
            throw ValidationException::withMessages(['login' => 'ইমেইল/নম্বর বা পাসওয়ার্ড মেলেনি। / Wrong email, number or password.']);
        }
        RateLimiter::clear('pw-login:'.hash('sha256', $login));
        $email = $member->email;

        $phone = Blood::normalizePhone((string) $member->phone);
        $user = ($member->verified ? User::where('member_id', $member->profile_id)->first() : null)
            ?? User::where('email', $email)->first()
            ?? ($phone ? User::where('phone', $phone)->first() : null);
        if (! $user) {
            if (! $phone) {
                throw ValidationException::withMessages(['login' => 'মূল সাইটের প্রোফাইলে মোবাইল নম্বর নেই। সেখানে নম্বর যোগ করুন বা ইমেইল লিংক দিয়ে যোগ দিন। / Your main-site profile has no phone number. Add one there, or join with an email link.']);
            }
            $user = new User(['phone' => $phone, 'source' => 'signup']);
        }
        if (! $user->name || ! $user->exists) {
            $user->name = trim((string) $member->fullName) ?: 'Member';
            $user->name_bn = trim((string) $member->fullNameBn) ?: null;
            $user->batch = (int) $member->sscBatch ?: null;
        }
        if ($member->verified) {
            $user->source = 'member';
            $user->member_id = $member->profile_id;
            $user->phone_verified_at ??= $user->phone === $phone ? now() : null;
        }
        if (! $user->email && ! User::where('email', $email)->whereKeyNot($user->id ?? 0)->exists()) {
            $user->email = $email;
        }
        if ($user->email === $email) {
            $user->email_verified_at ??= now();
        }
        $user->save();

        Auth::login($user, remember: true);
        $request->session()->forget(['otp_phone', 'otp_at']);
        $request->session()->regenerate();

        return redirect()->intended(route('me'));
    }

    public function sendCode(Request $request, Otp $otp): RedirectResponse
    {
        $phone = $this->phone($request);
        $error = $otp->send($phone, Client::ipHash($request));
        if ($error) {
            throw ValidationException::withMessages(['phone' => $error['error'] === 'wait'
                ? "একটু অপেক্ষা করুন: {$error['seconds']} সেকেন্ড পর আবার চাইতে পারবেন। / Wait {$error['seconds']} seconds before asking again."
                : 'অনেকবার কোড চাওয়া হয়েছে। পরে চেষ্টা করুন বা ইমেইল লিংক নিন। / Too many codes. Try later or use an email link.']);
        }
        $request->session()->put(['otp_phone' => $phone, 'otp_at' => now()->timestamp]);

        return back()->with('success', 'কোড পাঠানো হয়েছে / Code sent');
    }

    public function verifyCode(Request $request, Otp $otp): RedirectResponse
    {
        $phone = $this->phone($request);
        $request->validate(['code' => ['required', 'string', 'max:10']]);
        if (! $otp->verify($phone, (string) $request->input('code'))) {
            throw ValidationException::withMessages(['code' => 'কোড মেলেনি বা মেয়াদ শেষ। / Wrong or expired code.']);
        }
        $request->session()->forget(['otp_phone', 'otp_at']);

        $user = User::where('phone', $phone)->first();
        if (! $user) {
            // New number: confirmed, now fill in the donor form.
            $request->session()->put('verified_phone', ['phone' => $phone, 'at' => now()->timestamp]);

            return redirect()->route('join');
        }
        $user->forceFill(['phone_verified_at' => $user->phone_verified_at ?? now()])->save();
        Auth::login($user, remember: true);
        $request->session()->regenerate();

        return redirect()->intended(route('me'));
    }

    public function sendLink(Request $request, LoginLinks $links): RedirectResponse
    {
        $data = $request->validate(['email' => ['required', 'email', 'max:190']]);
        $email = strtolower(trim($data['email']));
        $keys = ['link-ip:'.Client::ipHash($request) => 5, 'link-email:'.hash('sha256', $email) => 3];
        foreach ($keys as $key => $max) {
            if (RateLimiter::tooManyAttempts($key, $max)) {
                throw ValidationException::withMessages(['email' => 'অনেকবার চাওয়া হয়েছে, পরে চেষ্টা করুন। / Too many requests, try later.']);
            }
        }
        foreach (array_keys($keys) as $key) {
            RateLimiter::hit($key, 3600);
        }
        $user = User::where('email', $email)->first();
        if ($user) {
            $links->send($user, $request->session()->get('url.intended'));
        } else {
            // Not on the list yet: a link that confirms the address and opens the donor form.
            $url = URL::temporarySignedRoute('join.email', now()->addMinutes(30), ['e' => Crypt::encryptString($email)]);
            Mail::to($email)->send(new JoinLinkMail($url));
        }

        // Same answer either way, so the form does not reveal who is listed.
        return back()->with('success', 'লিংক পাঠানো হয়েছে, ইমেইল দেখুন। / A link is on its way: check your email.');
    }

    public function consumeLink(Request $request, string $token, LoginLinks $links): RedirectResponse
    {
        $link = $links->consume($token);
        if (! $link) {
            return redirect()->route('login', ['mode' => 'email'])->with('error', 'লিংকটি পুরনো বা ব্যবহার হয়ে গেছে। নতুন লিংক নিন। / This link is used or expired.');
        }
        $user = $link->user;
        $user->forceFill(['email_verified_at' => $user->email_verified_at ?? now()])->save();
        Auth::login($user, remember: true);
        $request->session()->regenerate();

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
