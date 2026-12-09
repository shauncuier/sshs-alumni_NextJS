<?php

namespace App\Http\Controllers;

use App\Models\Donation;
use App\Models\DonorProfile;
use App\Models\User;
use App\Support\Blood;
use App\Support\Districts;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Become a donor: confirm a phone number by code, then one short form. */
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
            'codeSentTo' => $request->session()->get('otp_phone'),
            'member' => $user?->isMember() ? ['name' => $user->name, 'batch' => $user->batch] : null,
            'districts' => Districts::forSelect(),
            'defaultDistrict' => config('blood.default_district'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();
        $phone = $user?->phone ?? $this->verifiedPhone($request);
        abort_unless($phone, 403);
        if ($user?->donorProfile) {
            return redirect()->route('me');
        }

        $data = $request->validate([
            'name' => [$user?->isMember() ? 'nullable' : 'required', 'string', 'max:100'],
            'batch' => ['nullable', 'integer', 'between:1950,'.(now()->year + 1)],
            'email' => ['nullable', 'email', 'max:190', Rule::unique('users', 'email')->ignore($user?->id)],
            'blood_group' => ['required', Rule::in(Blood::GROUPS)],
            'district' => ['required', Rule::in(array_keys(Districts::all()))],
            'area' => ['nullable', 'string', 'max:120'],
            'last_donated' => ['nullable', 'date', 'before_or_equal:today', 'after:2000-01-01'],
        ]);

        DB::transaction(function () use (&$user, $phone, $data) {
            if (! $user) {
                $user = User::firstOrCreate(['phone' => $phone], [
                    'name' => $data['name'],
                    'batch' => $data['batch'] ?? null,
                    'email' => isset($data['email']) ? strtolower($data['email']) : null,
                    'source' => 'signup',
                    'phone_verified_at' => now(),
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
                'verified_at' => now(),
            ]);
            if (! empty($data['last_donated'])) {
                Donation::create(['user_id' => $user->id, 'donated_on' => $data['last_donated'], 'source' => 'reported']);
            }
        });

        $request->session()->forget('verified_phone');
        if (! Auth::check()) {
            Auth::login($user, remember: true);
            $request->session()->regenerate();
        }

        return redirect()->route('me')->with('success', 'স্বাগতম! আপনি এখন রক্তদাতা তালিকায়। / Welcome! You are on the donor list.');
    }

    /** A phone confirmed by code in the last 30 minutes. */
    private function verifiedPhone(Request $request): ?string
    {
        $v = $request->session()->get('verified_phone');

        return $v && now()->timestamp - $v['at'] < 1800 ? $v['phone'] : null;
    }
}
