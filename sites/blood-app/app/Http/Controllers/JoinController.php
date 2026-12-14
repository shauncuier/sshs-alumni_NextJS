<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Auth\LoginController;
use App\Models\Donation;
use App\Models\DonorProfile;
use App\Models\User;
use App\Services\JoinLinks;
use App\Support\AuthLog;
use App\Support\Blood;
use App\Support\Districts;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Become a donor: confirm an email by link (free) or a phone by SMS code, then one short form.
 * People who join here are guests; alumni members come from the main site.
 */
class JoinController extends Controller
{
    public function show(Request $request): Response|RedirectResponse
    {
        $user = $request->user();
        if ($user?->donorProfile) {
            return redirect()->route('me');
        }

        return Inertia::render('join', [
            'verifiedPhone' => $user?->phone ?? $this->verifiedPhone($request),
            'verifiedEmail' => $user ? null : $this->verifiedEmail($request),
            'codeSentTo' => LoginController::codeSentTo($request),
            'member' => $user?->isMember() ? ['name' => $user->name, 'batch' => $user->batch] : null,
            'districts' => Districts::forSelect(),
            'defaultDistrict' => config('blood.default_district'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();
        $phone = $user?->phone ?? $this->verifiedPhone($request);
        $email = $phone ? null : $this->verifiedEmail($request);
        abort_unless($phone || $email, 403);
        if ($user?->donorProfile) {
            return redirect()->route('me');
        }
        $phoneChecked = (bool) $phone && (! $user || $user->phone_verified_at !== null || $user->isMember());
        if (! $phone) {
            // Joined by email: the number is typed, not checked, so an admin checks it before listing.
            $phone = Blood::normalizePhone((string) $request->input('phone'));
            $request->validate(['phone' => ['required']]);
            if (! $phone) {
                throw ValidationException::withMessages(['phone' => 'সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)। / Enter a Bangladesh mobile number.']);
            }
            if (User::where('phone', $phone)->exists()) {
                throw ValidationException::withMessages(['phone' => 'এই নম্বর আগেই তালিকায় আছে। এই নম্বর দিয়ে সাইন ইন করুন। / This number is already listed: sign in with it.']);
            }
        }

        $data = $request->validate([
            'name' => [$user?->isMember() ? 'nullable' : 'required', 'string', 'max:100'],
            'batch' => ['nullable', 'integer', 'between:1950,'.(now()->year + 1)],
            'email' => ['nullable', 'email', 'max:190', Rule::unique('users', 'email')->ignore($user?->id)],
            'blood_group' => ['required', Rule::in(Blood::GROUPS)],
            'district' => ['required', Rule::in(array_keys(Districts::all()))],
            'area' => ['nullable', 'string', 'max:120'],
            'last_donated' => ['nullable', 'date', 'before_or_equal:today', 'after:2000-01-01'],
            'consent' => ['accepted'],
        ], [
            'consent.accepted' => 'যোগ দিতে সম্মতির ঘরে টিক দিন। / Tick the consent box to join.',
        ]);

        DB::transaction(function () use (&$user, $phone, $email, $phoneChecked, $data) {
            if (! $user) {
                $user = User::firstOrCreate(['phone' => $phone], [
                    'name' => $data['name'],
                    'batch' => $data['batch'] ?? null,
                    'email' => $email ?? (isset($data['email']) ? strtolower($data['email']) : null),
                    'source' => 'signup',
                    'phone_verified_at' => $phoneChecked ? now() : null,
                    'email_verified_at' => $email ? now() : null,
                ]);
            } elseif (! $user->isMember()) {
                $user->update(array_filter(['name' => $data['name'] ?? null, 'batch' => $data['batch'] ?? null, 'email' => $data['email'] ?? null]));
            }
            DonorProfile::create([
                'user_id' => $user->id,
                'blood_group' => $data['blood_group'],
                'district' => $data['district'],
                'area' => $data['area'] ?? null,
                'last_donated' => $data['last_donated'] ?? null,
                'verified_at' => $phoneChecked ? now() : null,
                'consented_at' => now(),
            ]);
            if (! empty($data['last_donated'])) {
                Donation::create(['user_id' => $user->id, 'donated_on' => $data['last_donated'], 'source' => 'reported']);
            }
        });

        $request->session()->forget(['verified_phone', 'verified_email']);
        if (! Auth::check()) {
            Auth::login($user, remember: true);
            $request->session()->regenerate();
        }

        return redirect()->route('me')->with('success', $phoneChecked
            ? 'স্বাগতম! আপনি এখন রক্তদাতা তালিকায়। / Welcome! You are on the donor list.'
            : 'স্বাগতম! অ্যাডমিন নম্বর যাচাই করলেই তালিকায় দেখাবে। / Welcome! You will be listed once an admin checks your number.');
    }

    /** Opened from the emailed join link: the address is confirmed for 30 minutes. */
    public function fromEmail(Request $request, string $token, JoinLinks $links): RedirectResponse
    {
        $email = $links->consume($token);
        if (! $email) {
            AuthLog::event('join_link.expired');

            return redirect()->route('login', ['mode' => 'email'])->with('error', 'লিংকটি পুরনো বা ব্যবহার হয়ে গেছে। ইমেইল দিয়ে নতুন লিংক নিন। / This link is used or expired: ask for a new one.');
        }
        $user = User::where('email', $email)->first();
        if ($user) {
            Auth::login($user, remember: true);
            $request->session()->regenerate();
            AuthLog::event('join_link.ok', ['email' => $email, 'result' => 'already listed, signed in', 'as' => $user->source]);

            return redirect()->route('me');
        }
        $request->session()->put('verified_email', ['email' => $email, 'at' => now()->timestamp]);
        AuthLog::event('join_link.ok', ['email' => $email, 'result' => 'to join form']);

        return redirect()->route('join');
    }

    /** Join links from before 13 Dec 2026 (signed URLs): send the person for a new one. */
    public function oldEmailLink(): RedirectResponse
    {
        AuthLog::event('join_link.old_format');

        return redirect()->route('login', ['mode' => 'email'])->with('error', 'এই লিংকটি আর কাজ করে না। ইমেইল দিয়ে নতুন লিংক নিন। / This link no longer works: ask for a new one.');
    }

    private function verifiedEmail(Request $request): ?string
    {
        $v = $request->session()->get('verified_email');

        return $v && now()->timestamp - $v['at'] < 1800 ? $v['email'] : null;
    }

    /** A phone confirmed by code in the last 30 minutes. */
    private function verifiedPhone(Request $request): ?string
    {
        $v = $request->session()->get('verified_phone');

        return $v && now()->timestamp - $v['at'] < 1800 ? $v['phone'] : null;
    }
}
