<?php

namespace App\Http\Controllers;

use App\Models\BloodBank;
use App\Models\Donation;
use App\Models\User;
use App\Support\Badges;
use App\Support\Districts;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Blood banks and hospitals, top donors, who can give. */
class DirectoryController extends Controller
{
    public function banks(Request $request): Response
    {
        $district = Districts::exists($request->query('district')) ? $request->query('district') : null;
        $q = trim(mb_substr((string) $request->query('q'), 0, 60));

        $banks = BloodBank::where('active', true)
            ->when($district, fn ($w) => $w->where('district', $district))
            ->when($q !== '', fn ($w) => $w->where(fn ($x) => $x->where('name', 'like', "%$q%")->orWhere('name_bn', 'like', "%$q%")->orWhere('address', 'like', "%$q%")))
            ->orderByDesc('verified')->orderBy('district')->orderBy('name')->get()
            ->map(fn (BloodBank $b) => [
                'id' => $b->id,
                'name' => $b->name,
                'name_bn' => $b->name_bn,
                'type' => $b->type,
                'district_name' => Districts::name($b->district),
                'address' => $b->address,
                'phones' => $b->phones ?? [],
                'hours' => $b->hours,
                'is_24h' => $b->is_24h,
                'map_url' => $b->map_url,
                'verified' => $b->verified,
            ]);

        return Inertia::render('banks/index', [
            'banks' => $banks,
            'filters' => ['district' => $district, 'q' => $q],
            'districts' => Districts::forSelect(),
        ]);
    }

    public function leaderboard(): Response
    {
        $top = fn ($since) => Donation::query()
            ->join('donor_profiles', 'donor_profiles.user_id', '=', 'donations.user_id')
            ->where('donor_profiles.show_on_board', true)->where('donor_profiles.opted_out', false)
            ->when($since, fn ($q) => $q->where('donated_on', '>=', $since))
            ->selectRaw('donations.user_id, COUNT(*) AS n, MAX(donated_on) AS last')
            ->groupBy('donations.user_id')->orderByDesc('n')->orderByDesc('last')->limit(20)->get();

        $present = function ($rows) {
            $users = User::with('donorProfile')->whereIn('id', $rows->pluck('user_id'))->get()->keyBy('id');

            return $rows->map(fn ($r) => [
                'name' => $users[$r->user_id]->name,
                'name_bn' => $users[$r->user_id]->name_bn,
                'batch' => $users[$r->user_id]->batch,
                'group' => $users[$r->user_id]->donorProfile?->blood_group,
                'count' => (int) $r->n,
                'badge' => collect(Badges::for((int) $r->n))->where('earned', true)->last(),
            ])->values();
        };

        return Inertia::render('leaderboard', [
            'year' => $present($top(now()->startOfYear())),
            'allTime' => $present($top(null)),
            'thisYear' => now()->year,
            'totalDonations' => Donation::count(),
            'donationsYear' => Donation::where('donated_on', '>=', now()->startOfYear())->count(),
        ]);
    }
}
