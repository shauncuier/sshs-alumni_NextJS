<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\BloodRequest;
use App\Models\Donation;
use App\Models\DonorProfile;
use App\Models\SmsLog;
use App\Services\Sms;
use App\Support\Blood;
use App\Support\Districts;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Sms $sms): Response
    {
        $since = now()->subDays(29)->startOfDay();
        $perDay = BloodRequest::where('created_at', '>=', $since)
            ->selectRaw('DATE(created_at) d, COUNT(*) n, SUM(status = "fulfilled") f')->groupBy('d')->get()->keyBy('d');
        $days = [];
        for ($i = 0; $i < 30; $i++) {
            $d = $since->copy()->addDays($i)->toDateString();
            $days[] = ['date' => $d, 'label' => $since->copy()->addDays($i)->format('j M'), 'requests' => (int) ($perDay[$d]->n ?? 0), 'fulfilled' => (int) ($perDay[$d]->f ?? 0)];
        }
        $closed = BloodRequest::where('created_at', '>=', $since)->whereIn('status', ['fulfilled', 'expired', 'closed'])->count();
        $fulfilled = BloodRequest::where('created_at', '>=', $since)->where('status', 'fulfilled')->count();
        $byGroup = DonorProfile::listed()->selectRaw('blood_group g, COUNT(*) n, SUM(available = 1 AND (last_donated IS NULL OR last_donated <= ?)) r', [now()->subDays(Blood::gapDays())->toDateString()])
            ->groupBy('g')->get()->keyBy('g');
        $byDistrict = DonorProfile::listed()->selectRaw('district, COUNT(*) n')->groupBy('district')->orderByDesc('n')->limit(8)->get()
            ->map(fn ($r) => ['name' => Districts::bangla($r->district), 'n' => (int) $r->n]);
        $smsMonth = SmsLog::where('created_at', '>=', now()->startOfMonth())->where('status', 'sent');

        return Inertia::render('admin/dashboard', [
            'kpi' => [
                'donors' => DonorProfile::listed()->count(),
                'ready' => DonorProfile::ready()->count(),
                'pending' => DonorProfile::whereNull('verified_at')->where('opted_out', false)->count(),
                'open' => BloodRequest::active()->count(),
                'fulfilRate' => $closed ? (int) round($fulfilled / $closed * 100) : null,
                'donationsMonth' => Donation::where('donated_on', '>=', now()->startOfMonth())->count(),
                'smsToday' => $sms->sentToday(),
                'smsCap' => \App\Models\Setting::int('sms_daily_cap'),
                'smsMonthParts' => (int) $smsMonth->sum('parts'),
                'smsMonthCost' => round((int) $smsMonth->sum('parts') * (float) config('blood.sms.cost_per_part'), 2),
            ],
            'days' => $days,
            'groups' => collect(Blood::GROUPS)->map(fn ($g) => ['group' => $g, 'n' => (int) ($byGroup[$g]->n ?? 0), 'ready' => (int) ($byGroup[$g]->r ?? 0)]),
            'districts' => $byDistrict,
            'urgent' => BloodRequest::active()->where('needed_by', '<=', today()->addDay())
                ->whereDoesntHave('responses', fn ($q) => $q->whereIn('status', ['can_donate', 'donated']))
                ->orderBy('needed_by')->limit(8)->get()->map(fn ($r) => \App\Support\Present::request($r) + ['contact_phone' => $r->contact_phone, 'contact_name' => $r->contact_name]),
        ]);
    }
}
