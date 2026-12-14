<?php

namespace App\Http\Controllers;

use App\Models\BloodBank;
use App\Models\BloodRequest;
use App\Models\RequestNotification;
use App\Models\RequestReport;
use App\Models\User;
use App\Services\Otp;
use App\Services\RequestDispatcher;
use App\Services\RequestManager;
use App\Support\Blood;
use App\Support\Client;
use App\Support\Districts;
use App\Support\Present;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class RequestController extends Controller
{
    private const YES = ['can_donate', 'donated'];

    /** Public board of open requests: no names or numbers. */
    public function index(Request $request): Response
    {
        $district = Districts::exists($request->query('district')) ? $request->query('district') : null;
        $base = fn () => BloodRequest::whereNull('target_user_id')
            ->withCount(['responses as yes_count' => fn ($q) => $q->whereIn('status', self::YES)])
            ->when($district, fn ($q) => $q->where('district', $district));

        return Inertia::render('requests/index', [
            'filters' => ['district' => $district],
            'active' => $base()->active()->orderBy('needed_by')->latest('id')->limit(60)->get()->map(fn ($r) => Present::request($r)),
            'recent' => $base()->where('status', 'fulfilled')->latest('closed_at')->limit(8)->get()->map(fn ($r) => Present::request($r)),
            'districts' => Districts::forSelect(),
        ]);
    }

    public function create(Request $request): Response
    {
        $target = null;
        if ($request->filled('to')) {
            $u = User::with('donorProfile')->find((int) $request->query('to'));
            if ($u?->donorProfile?->isListed()) {
                $target = Present::donor($u->donorProfile, $u->donations()->count());
            }
        }
        $user = $request->user();
        $pending = $request->session()->get('pending_request');

        return Inertia::render('requests/new', [
            'prefill' => [
                'patient_group' => Blood::isGroup($request->query('group')) ? $request->query('group') : ($target['group'] ?? ''),
                'district' => Districts::exists($request->query('district')) ? $request->query('district') : config('blood.default_district'),
                'contact_name' => $user?->name_bn ?: $user?->name ?? '',
                'contact_phone' => $user?->phone ?? '',
            ],
            // A request from this number goes out without an SMS code.
            'verifiedPhone' => $user?->phone_verified_at ? $user->phone : null,
            'target' => $target,
            'pending' => $pending ? ['contact_phone' => $pending['contact_phone'], 'patient_group' => $pending['patient_group'], 'hospital' => $pending['hospital']] : null,
            // "Edit details" after the SMS step brings the typed form back.
            'draft' => $request->session()->get('request_draft'),
            'banks' => BloodBank::where('active', true)->orderBy('name')->get(['id', 'name', 'name_bn', 'district']),
            'districts' => Districts::forSelect(),
        ]);
    }

    public function store(Request $request, Otp $otp, RequestManager $manager): RedirectResponse
    {
        $data = $request->validate([
            'patient_group' => ['required', Rule::in(Blood::GROUPS)],
            'patient_name' => ['nullable', 'string', 'max:100'],
            'component' => ['required', Rule::in(BloodRequest::COMPONENTS)],
            'urgency' => ['required', Rule::in(BloodRequest::URGENCIES)],
            'units' => ['required', 'integer', 'between:1,10'],
            'hospital' => ['required', 'string', 'max:150'],
            'bank_id' => ['nullable', 'integer', 'exists:blood_banks,id'],
            'district' => ['required', Rule::in(array_keys(Districts::all()))],
            'needed_by' => ['required', 'date', 'after_or_equal:today', 'before_or_equal:'.now()->addDays(30)->toDateString()],
            'contact_name' => ['required', 'string', 'max:100'],
            'contact_phone' => ['required', 'string', 'max:20'],
            'relationship' => ['nullable', 'string', 'max:30'],
            'alt_phone' => ['nullable', 'string', 'max:20'],
            'note' => ['nullable', 'string', 'max:500'],
            'target_user_id' => ['nullable', 'integer', 'exists:users,id'],
            'website' => ['prohibited'], // honeypot
        ], [], ['patient_group' => 'blood group']);

        $data['contact_phone'] = Blood::normalizePhone($data['contact_phone'])
            ?? throw ValidationException::withMessages(['contact_phone' => 'সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)। / Enter a Bangladesh mobile number.']);
        if (! empty($data['alt_phone'])) {
            $data['alt_phone'] = Blood::normalizePhone($data['alt_phone'])
                ?? throw ValidationException::withMessages(['alt_phone' => 'সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)। / Enter a Bangladesh mobile number.']);
            if ($data['alt_phone'] === $data['contact_phone']) {
                $data['alt_phone'] = null;
            }
        }

        if (! empty($data['target_user_id'])) {
            $target = User::with('donorProfile')->find($data['target_user_id']);
            if (! $target?->donorProfile?->isListed()) {
                throw ValidationException::withMessages(['target_user_id' => 'এই রক্তদাতা এখন তালিকায় নেই। / This donor is no longer listed.']);
            }
            if (! in_array($target->donorProfile->blood_group, Blood::donorGroupsFor($data['patient_group']), true)) {
                throw ValidationException::withMessages(['patient_group' => "রোগীর {$data['patient_group']} গ্রুপের সাথে এই রক্তদাতার {$target->donorProfile->blood_group} মেলে না। / This donor's group does not match the patient."]);
            }
        }

        $this->checkLimits($request, $data['contact_phone']);

        // Sent at once only when the contact number is the signed-in person's own verified number.
        $user = $request->user();
        if ($user && $user->phone_verified_at && $user->phone === $data['contact_phone']) {
            $r = $manager->create($data, $user, Client::ipHash($request));

            return redirect()->route('requests.show', $r->code)->with('success', 'অনুরোধ পাঠানো হয়েছে। / Request sent.');
        }

        // Any other number (guest, or a signed-in person giving another number): SMS code first.
        $error = $otp->send($data['contact_phone'], Client::ipHash($request));
        if ($error) {
            throw ValidationException::withMessages(['contact_phone' => $error['error'] === 'wait'
                ? "একটু অপেক্ষা করুন: {$error['seconds']} সেকেন্ড। / Wait {$error['seconds']} seconds."
                : 'অনেকবার কোড চাওয়া হয়েছে, পরে চেষ্টা করুন। / Too many codes, try later.']);
        }
        $request->session()->put('pending_request', $data + ['at' => now()->timestamp]);
        $request->session()->put('request_draft', $data);

        return redirect()->route('requests.create')->with('success', 'কোড পাঠানো হয়েছে / Code sent');
    }

    /** Step 2: the SMS code proves the contact number; then the request is created. */
    public function confirm(Request $request, Otp $otp, RequestManager $manager): RedirectResponse
    {
        $pending = $request->session()->get('pending_request');
        if (! $pending || now()->timestamp - $pending['at'] > 1800) {
            $request->session()->forget('pending_request');

            return redirect()->route('requests.create')->with('error', 'সময় শেষ, আবার পূরণ করুন। / Timed out, please fill in again.');
        }
        $request->validate(['code' => ['required', 'string', 'max:10']]);
        if (! $otp->verify($pending['contact_phone'], (string) $request->input('code'))) {
            throw ValidationException::withMessages(['code' => 'কোড মেলেনি বা মেয়াদ শেষ। / Wrong or expired code.']);
        }

        // The number is now proven, whoever owns it.
        User::where('phone', $pending['contact_phone'])->whereNull('phone_verified_at')->update(['phone_verified_at' => now()]);

        $user = $request->user();
        if (! $user) {
            $user = User::firstOrCreate(['phone' => $pending['contact_phone']], [
                'name' => $pending['contact_name'],
                'source' => 'signup',
                'phone_verified_at' => now(),
            ]);
            Auth::login($user, remember: true);
            $request->session()->regenerate();
        }
        $request->session()->forget(['pending_request', 'request_draft']);
        unset($pending['at']);
        $this->checkLimits($request, $pending['contact_phone'], countIt: false);
        $r = $manager->create($pending, $user, Client::ipHash($request));

        return redirect()->route('requests.show', $r->code)->with('success', 'অনুরোধ পাঠানো হয়েছে। / Request sent.');
    }

    public function cancelPending(Request $request): RedirectResponse
    {
        $request->session()->forget('pending_request');

        return redirect()->route('requests.create');
    }

    public function show(Request $request, BloodRequest $bloodRequest, ?string $token = null): Response
    {
        $r = $bloodRequest->loadCount(['responses as yes_count' => fn ($q) => $q->whereIn('status', self::YES)]);
        $user = $request->user();
        $donor = $this->donorFor($request, $r, $token);
        if ($token && $donor) {
            RequestNotification::where('token', $token)->whereNull('opened_at')->update(['opened_at' => now()]);
        }
        $isOwner = $r->isOwnedBy($user);
        $isAdmin = $user && $user->role !== 'user';
        $myResponse = $donor ? $r->responses()->where('user_id', $donor->id)->value('status') : null;
        $compatible = Blood::donorGroupsFor($r->patient_group);
        $donorProfile = $donor?->donorProfile;

        // Signed-in same-group donor who was not told can still offer, on public requests.
        $canOffer = ! $isOwner && $r->isActive() && $donorProfile && $donorProfile->isListed()
            && in_array($donorProfile->blood_group, $compatible, true)
            && ($r->target_user_id === null || $r->target_user_id === $donor->id);

        $responders = $isOwner
            ? $r->responses()->with('user.donorProfile')->whereIn('status', self::YES)->latest('updated_at')->get()->map(fn ($x) => [
                'id' => $x->user->id,
                'name' => $x->user->displayName(),
                'batch' => $x->user->batch,
                'group' => $x->user->donorProfile?->blood_group,
                'place' => $x->user->donorProfile?->place(),
                'phone' => $x->user->phone,
                'status' => $x->status,
                'at' => $x->updated_at?->locale('bn')->diffForHumans(),
            ])
            : [];

        return Inertia::render('requests/show', [
            'request' => Present::request($r) + [
                'note' => $isOwner || $donor ? $r->note : null,
                'patient_name' => $isOwner || $isAdmin ? $r->patient_name : null,
                'relationship' => $isOwner || $myResponse === 'can_donate' || $myResponse === 'donated' ? $r->relationship : null,
                'alt_phone' => $isOwner || $myResponse === 'can_donate' || $myResponse === 'donated' ? $r->alt_phone : null,
                'contact_name' => $isOwner || $myResponse === 'can_donate' || $myResponse === 'donated' ? $r->contact_name : null,
                'contact_phone' => $isOwner || $myResponse === 'can_donate' || $myResponse === 'donated' ? $r->contact_phone : null,
                'target_name' => $isOwner && $r->target ? $r->target->displayName() : null,
                'notified' => $r->notified_count,
                'escalation_level' => $r->escalation_level,
                'created_at' => $r->created_at?->format('j M, g:i A'),
            ],
            'viewer' => $isOwner ? 'owner' : ($donor ? 'donor' : 'public'),
            'token' => $donor && $token ? $token : null,
            'myResponse' => $myResponse,
            'canOffer' => (bool) $canOffer,
            'donorGroup' => $donorProfile?->blood_group,
            'compatible' => $compatible,
            'responders' => $responders,
            'shareUrl' => route('requests.show', $r->code),
            'reported' => ! $isOwner && RequestReport::where('request_id', $r->id)->where('ip_hash', Client::ipHash($request))->exists(),
        ]);
    }

    /** Anyone can flag a request as fake, asking for money, wrong or abusive; admins are emailed. */
    public function report(Request $request, BloodRequest $bloodRequest, RequestDispatcher $dispatcher): RedirectResponse
    {
        abort_if($bloodRequest->isOwnedBy($request->user()), 403);
        $data = $request->validate([
            'reason' => ['required', Rule::in(RequestReport::REASONS)],
            'note' => ['nullable', 'string', 'max:300'],
            'website' => ['prohibited'],
        ]);
        $report = RequestReport::firstOrCreate(
            ['request_id' => $bloodRequest->id, 'ip_hash' => Client::ipHash($request)],
            ['user_id' => $request->user()?->id, 'reason' => $data['reason'], 'note' => $data['note'] ?? null],
        );
        if ($report->wasRecentlyCreated) {
            $count = $bloodRequest->reports()->whereNull('resolved_at')->count();
            app()->terminating(fn () => $dispatcher->tellAdmin('Request reported: '.$bloodRequest->reference(), [
                'Reason: '.$data['reason'].(! empty($data['note']) ? ' - '.$data['note'] : ''),
                "Open reports on this request: $count",
                $bloodRequest->patient_group.' at '.$bloodRequest->hospital.', contact '.$bloodRequest->contact_name.' '.$bloodRequest->contact_phone,
            ], $bloodRequest));
        }

        return back()->with('success', 'ধন্যবাদ, অ্যাডমিনকে জানানো হয়েছে। / Thank you, the admins have been told.');
    }

    /** Find your own request by its reference and the contact number, proven by an SMS code. */
    public function track(Request $request): Response|RedirectResponse
    {
        $pending = $request->session()->get('track');

        return Inertia::render('requests/track', [
            'pending' => $pending && now()->timestamp - $pending['at'] < 1800 ? ['phone' => $pending['phone'], 'ref' => BloodRequest::REF_PREFIX.$pending['code']] : null,
        ]);
    }

    public function trackSend(Request $request, Otp $otp): RedirectResponse
    {
        $data = $request->validate(['ref' => ['required', 'string', 'max:20'], 'phone' => ['required', 'string', 'max:20']]);
        $code = BloodRequest::codeFromReference($data['ref']);
        $phone = Blood::normalizePhone($data['phone']);
        $r = $code && $phone ? BloodRequest::with('requester')->where('code', $code)->first() : null;
        // One answer for a wrong reference and a wrong number, so neither can be guessed.
        if (! $r || ($r->contact_phone !== $phone && $r->requester?->phone !== $phone)) {
            throw ValidationException::withMessages(['ref' => 'রেফারেন্স আর নম্বর মেলেনি। অনুরোধের সময় দেওয়া নম্বর লিখুন। / Reference and number do not match.']);
        }
        if ($r->isOwnedBy($request->user())) {
            return redirect()->route('requests.show', $r->code);
        }
        $error = $otp->send($phone, Client::ipHash($request));
        if ($error) {
            throw ValidationException::withMessages(['phone' => $error['error'] === 'wait'
                ? "একটু অপেক্ষা করুন: {$error['seconds']} সেকেন্ড। / Wait {$error['seconds']} seconds."
                : 'অনেকবার কোড চাওয়া হয়েছে, পরে চেষ্টা করুন। / Too many codes, try later.']);
        }
        $request->session()->put('track', ['code' => $r->code, 'phone' => $phone, 'at' => now()->timestamp]);

        return redirect()->route('requests.track')->with('success', 'কোড পাঠানো হয়েছে / Code sent');
    }

    public function trackVerify(Request $request, Otp $otp): RedirectResponse
    {
        $pending = $request->session()->get('track');
        if (! $pending || now()->timestamp - $pending['at'] > 1800) {
            $request->session()->forget('track');

            return redirect()->route('requests.track')->with('error', 'সময় শেষ, আবার চেষ্টা করুন। / Timed out, please try again.');
        }
        $request->validate(['code' => ['required', 'string', 'max:10']]);
        if (! $otp->verify($pending['phone'], (string) $request->input('code'))) {
            throw ValidationException::withMessages(['code' => 'কোড মেলেনি বা মেয়াদ শেষ। / Wrong or expired code.']);
        }
        $r = BloodRequest::where('code', $pending['code'])->firstOrFail();
        $user = User::firstOrCreate(['phone' => $pending['phone']], [
            'name' => $r->contact_name,
            'source' => 'signup',
            'phone_verified_at' => now(),
        ]);
        if (! $user->phone_verified_at) {
            $user->update(['phone_verified_at' => now()]);
        }
        $request->session()->forget('track');
        Auth::login($user, remember: true);
        $request->session()->regenerate();

        return redirect()->route('requests.show', $r->code);
    }

    public function trackCancel(Request $request): RedirectResponse
    {
        $request->session()->forget('track');

        return redirect()->route('requests.track');
    }

    public function respond(Request $request, BloodRequest $bloodRequest, RequestManager $manager): RedirectResponse
    {
        $data = $request->validate([
            'status' => ['required', Rule::in(['can_donate', 'cannot', 'withdrawn', 'donated'])],
            'token' => ['nullable', 'string', 'max:12'],
        ]);
        $donor = $this->donorFor($request, $bloodRequest, $data['token'] ?? null);
        abort_unless($donor && $donor->donorProfile, 403);
        if (! $bloodRequest->isActive() && $data['status'] !== 'donated') {
            return back()->with('error', 'এই অনুরোধ আর খোলা নেই। / This request is closed.');
        }
        $compatible = in_array($donor->donorProfile->blood_group, Blood::donorGroupsFor($bloodRequest->patient_group), true);
        abort_unless($compatible, 403);
        if (RateLimiter::tooManyAttempts('respond:'.$donor->id, 30)) {
            abort(429);
        }
        RateLimiter::hit('respond:'.$donor->id, 3600);

        $manager->respond($bloodRequest, $donor, $data['status']);
        $msg = match ($data['status']) {
            'can_donate' => 'ধন্যবাদ! রোগীর লোকজনকে জানানো হয়েছে, নিচে তাদের নম্বর। / Thank you! The family has been told.',
            'donated' => 'আপনার রক্তদান রেকর্ড হয়েছে। ধন্যবাদ! / Your donation is recorded. Thank you!',
            'withdrawn' => 'ঠিক আছে, আপনার "হ্যাঁ" তুলে নেওয়া হয়েছে। / Your yes is withdrawn.',
            default => 'ঠিক আছে, জানানোর জন্য ধন্যবাদ। / Thanks for letting us know.',
        };

        return back()->with('success', $msg);
    }

    /** Requester: a responder gave blood. */
    public function confirmDonor(Request $request, BloodRequest $bloodRequest, User $user, RequestManager $manager): RedirectResponse
    {
        abort_unless($bloodRequest->isOwnedBy($request->user()), 403);
        abort_unless($bloodRequest->responses()->where('user_id', $user->id)->whereIn('status', self::YES)->exists(), 404);
        $manager->recordDonation($bloodRequest, $user, $request->user());

        return back()->with('success', 'রক্তদান রেকর্ড হয়েছে। / Donation recorded.');
    }

    public function received(Request $request, BloodRequest $bloodRequest, RequestManager $manager): RedirectResponse
    {
        abort_unless($bloodRequest->isOwnedBy($request->user()), 403);
        $data = $request->validate(['units_received' => ['required', 'integer', 'min:0', 'max:'.$bloodRequest->units]]);
        $manager->setReceived($bloodRequest, (int) $data['units_received']);

        return back()->with('success', 'আপডেট হয়েছে। / Updated.');
    }

    public function close(Request $request, BloodRequest $bloodRequest, RequestManager $manager): RedirectResponse
    {
        abort_unless($bloodRequest->isOwnedBy($request->user()), 403);
        $data = $request->validate(['status' => ['required', Rule::in(['fulfilled', 'closed', 'cancelled'])]]);
        abort_unless($bloodRequest->isActive(), 409);
        if ($data['status'] === 'fulfilled') {
            $manager->setReceived($bloodRequest, $bloodRequest->units);
        } else {
            $manager->close($bloodRequest, $data['status']);
        }

        return back()->with('success', 'অনুরোধ বন্ধ করা হয়েছে। দাতাদের আর ফোন করা হবে না। / Request closed.');
    }

    /** The donor looking at this request: by SMS/email token, else the signed-in user. */
    private function donorFor(Request $request, BloodRequest $r, ?string $token): ?User
    {
        if ($token) {
            $n = RequestNotification::with('user.donorProfile')->where('request_id', $r->id)->where('token', $token)->first();
            if ($n) {
                return $n->user;
            }
        }
        $user = $request->user();

        return $user?->donorProfile && ! $r->isOwnedBy($user) ? $user->loadMissing('donorProfile') : null;
    }

    private function checkLimits(Request $request, string $phone, bool $countIt = true): void
    {
        $max = (int) config('blood.requests.max_open_per_phone', 3);
        if (BloodRequest::active()->where('contact_phone', $phone)->count() >= $max) {
            throw ValidationException::withMessages(['contact_phone' => "এই নম্বরে ইতিমধ্যে {$max}টি খোলা অনুরোধ আছে। আগেরগুলো বন্ধ করুন। / This number already has {$max} open requests."]);
        }
        if (! $countIt) {
            return;
        }
        $ip = 'req-ip:'.Client::ipHash($request);
        if (RateLimiter::tooManyAttempts($ip, 3) || RateLimiter::tooManyAttempts('req-all', 20)) {
            throw ValidationException::withMessages(['contact_phone' => 'অনেক অনুরোধ এসেছে, কিছুক্ষণ পর চেষ্টা করুন। / Too many requests, please try later.']);
        }
        RateLimiter::hit($ip, 86400);
        RateLimiter::hit('req-all', 3600);
    }
}
