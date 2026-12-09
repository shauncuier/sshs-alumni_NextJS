<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Donation;
use App\Models\DonorProfile;
use App\Models\User;
use App\Support\Blood;
use App\Support\Districts;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Staff see phone numbers here (needed to call donors). Every change is in the audit log. */
class DonorAdminController extends Controller
{
    public function index(Request $request): Response
    {
        $filter = in_array($request->query('show'), ['pending', 'paused', 'out', 'members', 'signups', 'staff'], true) ? $request->query('show') : 'all';
        $group = Blood::isGroup($request->query('group')) ? $request->query('group') : null;
        $q = trim((string) $request->query('q'));

        $page = User::with('donorProfile')->withCount('donations')
            ->when($filter !== 'staff', fn ($w) => $w->has('donorProfile'))
            ->when($filter === 'pending', fn ($w) => $w->whereHas('donorProfile', fn ($p) => $p->whereNull('verified_at')->where('opted_out', false)))
            ->when($filter === 'paused', fn ($w) => $w->whereHas('donorProfile', fn ($p) => $p->where('available', false)))
            ->when($filter === 'out', fn ($w) => $w->whereHas('donorProfile', fn ($p) => $p->where('opted_out', true)->orWhere('member_active', false)))
            ->when($filter === 'members', fn ($w) => $w->where('source', 'member'))
            ->when($filter === 'signups', fn ($w) => $w->where('source', 'signup'))
            ->when($filter === 'staff', fn ($w) => $w->whereIn('role', ['admin', 'moderator']))
            ->when($group, fn ($w) => $w->whereHas('donorProfile', fn ($p) => $p->where('blood_group', $group)))
            ->when($q !== '', fn ($w) => $w->where(fn ($x) => $x->where('name', 'like', "%$q%")->orWhere('name_bn', 'like', "%$q%")->orWhere('phone', 'like', '%'.Blood::asciiDigits($q).'%')->orWhere('batch', $q)))
            ->orderByRaw('(SELECT verified_at IS NULL FROM donor_profiles WHERE donor_profiles.user_id = users.id) DESC')
            ->latest('id')->paginate(30)->withQueryString();

        return Inertia::render('admin/donors', [
            'filters' => ['show' => $filter, 'group' => $group, 'q' => $q],
            'donors' => [
                'data' => collect($page->items())->map(fn (User $u) => [
                    'id' => $u->id,
                    'name' => $u->displayName(),
                    'phone' => $u->phone,
                    'email' => $u->email,
                    'batch' => $u->batch,
                    'source' => $u->source,
                    'role' => $u->role,
                    'group' => $u->donorProfile?->blood_group,
                    'place' => $u->donorProfile?->place(),
                    'district' => $u->donorProfile?->district,
                    'verified' => $u->donorProfile?->verified_at !== null,
                    'available' => (bool) $u->donorProfile?->available,
                    'opted_out' => (bool) $u->donorProfile?->opted_out,
                    'member_active' => (bool) ($u->donorProfile?->member_active ?? true),
                    'ready' => (bool) $u->donorProfile?->isReady(),
                    'last_donated' => $u->donorProfile?->last_donated?->format('j M Y'),
                    'donations' => $u->donations_count,
                    'joined' => $u->created_at->format('j M Y'),
                ]),
                'current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total(),
                'prev_page_url' => $page->previousPageUrl(), 'next_page_url' => $page->nextPageUrl(),
            ],
            'counts' => [
                'pending' => DonorProfile::whereNull('verified_at')->where('opted_out', false)->count(),
            ],
            'districts' => Districts::forSelect(),
        ]);
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        $data = $request->validate([
            'action' => ['required', Rule::in(['verify', 'unverify', 'pause', 'resume', 'remove', 'restore', 'role', 'donation'])],
            'role' => ['required_if:action,role', Rule::in(['user', 'moderator', 'admin'])],
            'donated_on' => ['required_if:action,donation', 'nullable', 'date', 'before_or_equal:today'],
        ]);
        $p = $user->donorProfile;
        switch ($data['action']) {
            case 'role':
                abort_unless($request->user()->isAdmin(), 403);
                abort_if($user->id === $request->user()->id, 422, 'You cannot change your own role.');
                $user->update(['role' => $data['role']]);
                break;
            case 'donation':
                abort_unless($p, 404);
                Donation::create(['user_id' => $user->id, 'donated_on' => $data['donated_on'], 'source' => 'admin', 'confirmed_by' => $request->user()->id]);
                $p->refreshLastDonated();
                break;
            default:
                abort_unless($p, 404);
                $p->update(match ($data['action']) {
                    'verify' => ['verified_at' => now()],
                    'unverify' => ['verified_at' => null],
                    'pause' => ['available' => false],
                    'resume' => ['available' => true],
                    'remove' => ['opted_out' => true],
                    'restore' => ['opted_out' => false],
                });
        }
        AuditLog::record('donor.'.$data['action'], $user, array_filter(['role' => $data['role'] ?? null, 'date' => $data['donated_on'] ?? null]));

        return back()->with('success', 'আপডেট হয়েছে। / Updated.');
    }
}
