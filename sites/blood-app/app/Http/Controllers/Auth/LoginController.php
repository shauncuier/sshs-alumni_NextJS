<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\LoginLinks;
use App\Services\Otp;
use App\Support\Blood;
use App\Support\Client;
use App\Support\LegacyLinks;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Sign in with a code by SMS, or a one-time link by email. No passwords. */
class LoginController extends Controller
{
    public function show(Request $request): Response|RedirectResponse
    {
        if ($request->user()) {
            return redirect()->intended(route('me'));
        }

        return Inertia::render('auth/login', [
            'codeSentTo' => $request->session()->get('otp_phone'),
            'mode' => $request->query('mode') === 'email' ? 'email' : 'phone',
        ]);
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
        $request->session()->put('otp_phone', $phone);

        return back()->with('success', 'কোড পাঠানো হয়েছে / Code sent');
    }

    public function verifyCode(Request $request, Otp $otp): RedirectResponse
    {
        $phone = $this->phone($request);
        $request->validate(['code' => ['required', 'string', 'max:10']]);
        if (! $otp->verify($phone, (string) $request->input('code'))) {
            throw ValidationException::withMessages(['code' => 'কোড মেলেনি বা মেয়াদ শেষ। / Wrong or expired code.']);
        }
        $request->session()->forget('otp_phone');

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
        }

        // Same answer either way, so the form does not reveal who is listed.
        return back()->with('success', 'এই ইমেইল তালিকায় থাকলে লিংক পাঠানো হয়েছে। / If this email is on the list, a link is on its way.');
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
            return redirect()->route('login')->with('error', 'পুরনো লিংকটি আর কাজ করছে না। ফোন নম্বর দিয়ে সাইন ইন করুন। / This old link no longer works. Sign in with your phone.');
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
