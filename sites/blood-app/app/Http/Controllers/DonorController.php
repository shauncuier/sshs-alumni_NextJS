<?php

namespace App\Http\Controllers;

use App\Models\DonorProfile;
use App\Support\Blood;
use App\Support\Districts;
use App\Support\Present;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Public donor list: name, batch, group, area. Never phone numbers. */
class DonorController extends Controller
{
    public function index(Request $request): Response
    {
        $group = Blood::isGroup($request->query('group')) ? $request->query('group') : null;
        $district = Districts::exists($request->query('district')) ? $request->query('district') : null;
        $q = trim(mb_substr((string) $request->query('q'), 0, 60));
        $readyOnly = $request->boolean('ready');

        $query = DonorProfile::listed()->with('user')->withCount('donations')
            ->join('users', 'users.id', '=', 'donor_profiles.user_id')
            ->select('donor_profiles.*')
            ->when($group, fn ($w) => $w->whereIn('blood_group', Blood::compatibleDonorGroups($group)))
            ->when($district, fn ($w) => $w->where('district', $district))
            ->when($readyOnly, fn ($w) => $w->ready())
            ->when($q !== '', function ($w) use ($q) {
                $digits = Blood::asciiDigits($q);
                if (preg_match('/^\d{4}$/', $digits)) {
                    $w->where('users.batch', (int) $digits);
                } else {
                    $like = '%'.addcslashes($q, '%_\\').'%';
                    $w->where(fn ($x) => $x->where('users.name', 'like', $like)->orWhere('users.name_bn', 'like', $like)->orWhere('donor_profiles.area', 'like', $like));
                }
            });

        $cutoff = now()->subDays(Blood::gapDays())->toDateString();
        $page = $query
            // Ready donors first, then the patient's own group, then batch.
            ->orderByRaw('CASE WHEN donor_profiles.available = 1 AND (donor_profiles.last_donated IS NULL OR donor_profiles.last_donated <= ?) THEN 0 ELSE 1 END', [$cutoff])
            ->when($group, fn ($w) => $w->orderByRaw('CASE WHEN donor_profiles.blood_group = ? THEN 0 ELSE 1 END', [$group]))
            ->orderBy('users.batch')
            ->paginate(24)->withQueryString();

        $readyCount = $group
            ? DonorProfile::ready()->whereIn('blood_group', Blood::compatibleDonorGroups($group))->when($district, fn ($w) => $w->where('district', $district))->count()
            : null;

        return Inertia::render('donors/index', [
            'filters' => ['group' => $group, 'district' => $district, 'q' => $q, 'ready' => $readyOnly],
            'donors' => [
                'data' => collect($page->items())->map(fn (DonorProfile $p) => Present::donor($p)),
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'total' => $page->total(),
                'prev_page_url' => $page->previousPageUrl(),
                'next_page_url' => $page->nextPageUrl(),
            ],
            'readyCount' => $readyCount,
            'compatible' => $group ? Blood::compatibleDonorGroups($group) : null,
            'districts' => Districts::forSelect(),
        ]);
    }
}
