<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\DonorProfile;
use App\Models\Setting;
use App\Models\SmsLog;
use App\Services\Sms;
use App\Support\Blood;
use App\Support\Districts;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Admin only: broadcast SMS, SMS and audit logs, settings. */
class SystemController extends Controller
{
    public function broadcast(Request $request, Sms $sms): Response
    {
        return Inertia::render('admin/broadcast', [
            'districts' => Districts::forSelect(),
            'remaining' => $sms->remainingToday(),
            'costPerPart' => (float) config('blood.sms.cost_per_part'),
            'log' => SmsLog::latest('id')->limit(50)->get(['id', 'to', 'purpose', 'parts', 'status', 'created_at'])->map(fn ($l) => [
                'id' => $l->id, 'to' => Blood::maskPhone($l->to), 'purpose' => $l->purpose, 'parts' => $l->parts, 'status' => $l->status, 'at' => $l->created_at->format('j M, g:i A'),
            ]),
        ]);
    }

    /** Step 1 counts recipients; step 2 (confirm=1 with the same count) sends. */
    public function sendBroadcast(Request $request, Sms $sms): RedirectResponse
    {
        $data = $request->validate([
            'groups' => ['array'],
            'groups.*' => [Rule::in(Blood::GROUPS)],
            'district' => ['nullable', Rule::in(array_keys(Districts::all()))],
            'ready_only' => ['boolean'],
            'message' => ['required', 'string', 'max:300'],
            'confirm' => ['boolean'],
            'expected' => ['nullable', 'integer'],
        ]);
        $phones = DonorProfile::listed()->with('user')
            ->when(! empty($data['groups']), fn ($q) => $q->whereIn('blood_group', $data['groups']))
            ->when($data['district'] ?? null, fn ($q) => $q->where('district', $data['district']))
            ->when($data['ready_only'] ?? false, fn ($q) => $q->ready())
            ->get()->pluck('user.phone')->filter()->unique()->values();
        $text = Sms::ascii($data['message']);
        $parts = Sms::parts($text);

        if (! ($data['confirm'] ?? false) || (int) ($data['expected'] ?? -1) !== $phones->count()) {
            return back()->with('preview', [
                'count' => $phones->count(),
                'parts' => $parts,
                'text' => $text,
                'cost' => round($phones->count() * $parts * (float) config('blood.sms.cost_per_part'), 2),
                'remaining' => $sms->remainingToday(),
            ]);
        }
        if ($phones->count() * $parts > $sms->remainingToday()) {
            return back()->with('error', 'আজকের এসএমএস সীমা পার হবে। / Over today\'s SMS cap.');
        }
        $sent = $sms->send($phones->all(), $text, 'broadcast');
        AuditLog::record('sms.broadcast', null, ['count' => $phones->count(), 'sent' => $sent, 'groups' => $data['groups'] ?? [], 'district' => $data['district'] ?? null]);

        return back()->with('success', "{$sent} জনকে পাঠানো হয়েছে। / Sent to {$sent}.");
    }

    /** Every action on the site: who, what, result, device. Filter by person, kind, failures, day. */
    public function audit(Request $request): Response
    {
        $kinds = [
            'login' => ['login.', 'legacy.', 'logout'],
            'requests' => ['requests.', 'request.'],
            'profile' => ['me.', 'join.'],
            'camps' => ['camps.'],
            'admin' => ['admin.', 'donor.', 'bank.', 'camp.', 'settings.', 'sms.', 'user.'],
        ];
        $kind = array_key_exists((string) $request->query('kind'), $kinds) ? $request->query('kind') : null;
        $errors = $request->boolean('errors');
        $q = trim((string) $request->query('q'));
        $digits = Blood::asciiDigits($q);
        $day = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $request->query('day')) ? $request->query('day') : null;

        $page = AuditLog::with('user')
            ->when($kind, fn ($w) => $w->where(function ($x) use ($kinds, $kind) {
                foreach ($kinds[$kind] as $prefix) {
                    $x->orWhere('action', 'like', $prefix.'%');
                }
            }))
            ->when($errors, fn ($w) => $w->where('result', 'error'))
            ->when($day, fn ($w) => $w->whereDate('created_at', $day))
            ->when($q !== '', fn ($w) => $w->where(function ($x) use ($q, $digits) {
                $x->whereHas('user', fn ($u) => $u->where('name', 'like', "%$q%")->orWhere('name_bn', 'like', "%$q%")
                    ->when($digits !== '', fn ($u) => $u->orWhere('phone', 'like', "%$digits%")))
                    ->orWhere('action', 'like', "%$q%")
                    ->when($digits !== '' && strlen($digits) >= 4, fn ($d) => $d->orWhere('details', 'like', "%$digits%"));
            }))
            ->latest('id')->paginate(50)->withQueryString();

        return Inertia::render('admin/audit', [
            'filters' => ['kind' => $kind, 'errors' => $errors, 'q' => $q, 'day' => $day],
            'entries' => [
                'data' => collect($page->items())->map(fn (AuditLog $a) => [
                    'id' => $a->id,
                    'who' => $a->user?->displayName(),
                    'phone' => $a->user?->phone ?? ($a->details['phone'] ?? null),
                    'role' => $a->user?->role,
                    'action' => $a->action,
                    'subject' => $a->subject_type ? $a->subject_type.' #'.$a->subject_id : null,
                    'details' => $a->details,
                    'result' => $a->result,
                    'device' => $a->device,
                    'ip' => $a->ip_hash ? substr($a->ip_hash, 0, 8) : null,
                    'at' => $a->created_at->format('j M Y, g:i:s A'),
                ]),
                'current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total(),
                'prev_page_url' => $page->previousPageUrl(), 'next_page_url' => $page->nextPageUrl(),
            ],
        ]);
    }

    public function settings(): Response
    {
        return Inertia::render('admin/settings', [
            'values' => collect(array_keys(Setting::DEFAULTS))->mapWithKeys(fn ($k) => [$k => (string) (Setting::get($k) ?? '')]),
            'smsMode' => config('blood.sms.mode'),
        ]);
    }

    public function saveSettings(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'sms_per_request' => ['required', 'integer', 'between:1,100'],
            'sms_daily_cap' => ['required', 'integer', 'between:0,5000'],
            'escalate_after_minutes' => ['required', 'integer', 'between:5,1440'],
            'banner' => ['nullable', 'string', 'max:300'],
        ]);
        foreach ($data as $k => $v) {
            Setting::put($k, $v === null ? null : (string) $v);
        }
        AuditLog::record('settings.update', null, $data);

        return back()->with('success', 'সংরক্ষিত। / Saved.');
    }
}
