<?php

namespace App\Http\Controllers;

use App\Models\BloodRequest;
use App\Models\CampRegistration;
use App\Models\Donation;
use App\Models\DonorProfile;
use App\Models\RequestResponse;
use App\Support\Badges;
use App\Support\Blood;
use App\Support\Districts;
use App\Support\Present;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** The signed-in person's own page: donor status, history, requests, camps. */
class MeController extends Controller
{
    public function show(Request $request): Response
    {
        $user = $request->user()->load('donorProfile');
        $p = $user->donorProfile;
        $donations = $user->donations()->get();

        $nearby = collect();
        if ($p?->isReady()) {
            $nearby = BloodRequest::active()->whereNull('target_user_id')
                ->where('district', $p->district)
                ->whereIn('patient_group', array_keys(array_filter(
                    array_combine(Blood::GROUPS, Blood::GROUPS),
                    fn ($g) => in_array($p->blood_group, Blood::compatibleDonorGroups($g), true),
                )))
                ->where(fn ($q) => $q->whereNull('requester_id')->orWhere('requester_id', '!=', $user->id))
                ->whereDoesntHave('responses', fn ($q) => $q->where('user_id', $user->id))
                ->withCount(['responses as yes_count' => fn ($q) => $q->whereIn('status', ['can_donate', 'donated'])])
                ->orderBy('needed_by')->limit(5)->get()->map(fn ($r) => Present::request($r));
        }

        return Inertia::render('me/index', [
            'profile' => $p ? [
                'group' => $p->blood_group,
                'district' => $p->district,
                'district_name' => Districts::name($p->district),
                'area' => $p->area,
                'available' => $p->available,
                'opted_out' => $p->opted_out,
                'show_on_board' => $p->show_on_board,
                'verified' => $p->verified_at !== null,
                'ready' => $p->isReady(),
                'last_donated' => $p->last_donated?->format('j M Y'),
                'next_date' => $p->nextEligibleDate()?->format('j M Y'),
                'days_left' => $p->nextEligibleDate() ? (int) now()->startOfDay()->diffInDays($p->nextEligibleDate()) : 0,
                'gap_days' => Blood::gapDays(),
            ] : null,
            'donations' => $donations->map(fn (Donation $d) => [
                'id' => $d->id,
                'date' => $d->donated_on->format('j M Y'),
                'place' => $d->place,
                'source' => $d->source,
                'can_delete' => in_array($d->source, ['reported', 'legacy'], true),
            ]),
            'badges' => Badges::for($donations->count()),
            'myRequests' => $user->bloodRequests()->withCount(['responses as yes_count' => fn ($q) => $q->whereIn('status', ['can_donate', 'donated'])])
                ->latest()->limit(10)->get()->map(fn ($r) => Present::request($r)),
            'myResponses' => RequestResponse::with('request')->where('user_id', $user->id)->whereIn('status', ['can_donate', 'donated'])
                ->latest('updated_at')->limit(10)->get()->filter(fn ($x) => $x->request)->map(fn ($x) => Present::request($x->request) + ['my_status' => $x->status])->values(),
            'myCamps' => CampRegistration::with('camp')->where('user_id', $user->id)->latest()->limit(5)->get()->filter(fn ($x) => $x->camp)->map(fn ($x) => [
                'id' => $x->camp->id,
                'title' => $x->camp->title_bn ?: $x->camp->title,
                'starts_at' => $x->camp->starts_at->format('j M, g:i A'),
                'venue' => $x->camp->venue,
                'status' => $x->status,
                'upcoming' => $x->camp->starts_at->isFuture(),
            ])->values(),
            'nearby' => $nearby,
            'districts' => Districts::forSelect(),
            'isMember' => $user->isMember(),
            'mainProfileUrl' => 'https://www.exsabujian.org/profile',
        ]);
    }

    public function updateStatus(Request $request): RedirectResponse
    {
        $p = $this->profile($request);
        $data = $request->validate([
            'available' => ['sometimes', 'boolean'],
            'show_on_board' => ['sometimes', 'boolean'],
            'opted_out' => ['sometimes', 'boolean'],
        ]);
        $p->update($data);

        $msg = match (true) {
            array_key_exists('opted_out', $data) && $data['opted_out'] => 'আপনি তালিকা থেকে বের হয়েছেন। কেউ আর অনুরোধ পাঠাবে না। / You left the list.',
            array_key_exists('opted_out', $data) => 'আবার তালিকায় স্বাগতম! / Welcome back to the list!',
            array_key_exists('available', $data) && ! $data['available'] => 'বিরতি চালু: আপনাকে অনুরোধ পাঠানো হবে না। / Paused: you will not get requests.',
            default => 'সংরক্ষিত হয়েছে। / Saved.',
        };

        return back()->with('success', $msg);
    }

    public function updateProfile(Request $request): RedirectResponse
    {
        $user = $request->user();
        $p = $this->profile($request);
        $member = $user->isMember();
        $data = $request->validate([
            'name' => [$member ? 'prohibited' : 'required', 'string', 'max:100'],
            'name_bn' => [$member ? 'prohibited' : 'nullable', 'string', 'max:100'],
            'batch' => [$member ? 'prohibited' : 'nullable', 'integer', 'between:1950,'.(now()->year + 1)],
            'email' => ['nullable', 'email', 'max:190', Rule::unique('users', 'email')->ignore($user->id)],
            'blood_group' => [$member ? 'prohibited' : 'required', Rule::in(Blood::GROUPS)],
            'district' => [$member ? 'prohibited' : 'required', Rule::in(array_keys(Districts::all()))],
            'area' => [$member ? 'prohibited' : 'nullable', 'string', 'max:120'],
        ]);
        if (! $member) {
            $user->fill(['name' => $data['name'], 'name_bn' => $data['name_bn'] ?? null, 'batch' => $data['batch'] ?? null]);
            $p->update(['blood_group' => $data['blood_group'], 'district' => $data['district'], 'area' => $data['area'] ?? null]);
        }
        if (($data['email'] ?? null) !== $user->email) {
            $user->email = isset($data['email']) ? strtolower($data['email']) : null;
            $user->email_verified_at = null;
        }
        $user->save();

        return back()->with('success', 'প্রোফাইল সংরক্ষিত হয়েছে। / Profile saved.');
    }

    public function addDonation(Request $request): RedirectResponse
    {
        $p = $this->profile($request);
        $data = $request->validate([
            'donated_on' => ['required', 'date', 'before_or_equal:today', 'after:1990-01-01'],
            'place' => ['nullable', 'string', 'max:150'],
        ]);
        if (Donation::where('user_id', $p->user_id)->whereDate('donated_on', $data['donated_on'])->exists()) {
            return back()->with('error', 'এই তারিখে রক্তদান আগেই লেখা আছে। / Already recorded for that date.');
        }
        Donation::create(['user_id' => $p->user_id, 'donated_on' => $data['donated_on'], 'place' => $data['place'] ?? null, 'source' => 'reported']);
        $p->refreshLastDonated();

        return back()->with('success', 'ধন্যবাদ! রক্তদান রেকর্ড হয়েছে। / Thank you! Donation recorded.');
    }

    public function deleteDonation(Request $request, Donation $donation): RedirectResponse
    {
        abort_unless($donation->user_id === $request->user()->id && in_array($donation->source, ['reported', 'legacy'], true), 403);
        $donation->delete();
        $this->profile($request)->refreshLastDonated();

        return back()->with('success', 'মুছে ফেলা হয়েছে। / Deleted.');
    }

    public function certificate(Request $request, Donation $donation): Response
    {
        abort_unless($donation->user_id === $request->user()->id, 403);
        $user = $request->user()->load('donorProfile');

        return Inertia::render('me/certificate', [
            'name' => $user->name,
            'name_bn' => $user->name_bn,
            'batch' => $user->batch,
            'group' => $user->donorProfile?->blood_group,
            'date' => $donation->donated_on->format('j F Y'),
            'place' => $donation->place,
            'number' => Donation::where('user_id', $user->id)->where('donated_on', '<=', $donation->donated_on)->count(),
            'serial' => 'ESB-'.str_pad((string) $donation->id, 6, '0', STR_PAD_LEFT),
        ]);
    }

    private function profile(Request $request): DonorProfile
    {
        $p = $request->user()->donorProfile;
        abort_unless($p, 404);

        return $p;
    }
}
