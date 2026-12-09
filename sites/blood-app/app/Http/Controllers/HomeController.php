<?php

namespace App\Http\Controllers;

use App\Models\BloodBank;
use App\Models\BloodRequest;
use App\Models\DonorProfile;
use App\Support\Blood;
use App\Support\Districts;
use App\Support\HomeContent;
use App\Support\Present;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    public function __invoke(): Response
    {
        $readyByGroup = DonorProfile::ready()->selectRaw('blood_group, COUNT(*) AS n')->groupBy('blood_group')->pluck('n', 'blood_group');
        $canGive = [];
        foreach (Blood::GROUPS as $g) {
            $canGive[$g] = (int) collect(Blood::compatibleDonorGroups($g))->sum(fn ($d) => $readyByGroup[$d] ?? 0);
        }

        $open = BloodRequest::active()->withCount(['responses as yes_count' => fn ($q) => $q->whereIn('status', ['can_donate', 'donated'])])
            ->whereNull('target_user_id')->orderBy('needed_by')->latest('id')->limit(4)->get();

        return Inertia::render('home', [
            'canGive' => $canGive,
            'stats' => [
                'ready' => (int) $readyByGroup->sum(),
                'donors' => DonorProfile::listed()->count(),
                'open' => BloodRequest::active()->count(),
                'fulfilledMonth' => BloodRequest::where('status', 'fulfilled')->where('closed_at', '>=', now()->startOfMonth())->count(),
                'fulfilledAll' => BloodRequest::where('status', 'fulfilled')->count(),
            ],
            'openRequests' => $open->map(fn ($r) => Present::request($r)),
            'compatible' => collect(Blood::GROUPS)->mapWithKeys(fn ($g) => [$g => Blood::compatibleDonorGroups($g)]),
            'districts' => Districts::forSelect(),
            'defaultDistrict' => config('blood.default_district'),
            'gapDays' => (int) config('blood.gap_days', 120),
            'hasBanks' => BloodBank::where('active', true)->exists(),
            'faq' => HomeContent::faq(),
        ]);
    }
}
