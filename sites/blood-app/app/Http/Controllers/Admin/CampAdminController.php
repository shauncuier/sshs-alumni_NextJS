<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Camp;
use App\Models\CampRegistration;
use App\Models\Donation;
use App\Support\Blood;
use App\Support\Districts;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CampAdminController extends Controller
{
    public function index(Request $request): Response
    {
        $selected = $request->integer('camp') ?: null;

        return Inertia::render('admin/camps', [
            'camps' => Camp::withCount(['registrations as registered' => fn ($q) => $q->where('status', '!=', 'cancelled'), 'registrations as attended' => fn ($q) => $q->where('status', 'attended')])
                ->latest('starts_at')->get()->map(fn (Camp $c) => $c->only(['id', 'title', 'title_bn', 'description', 'venue', 'district', 'capacity', 'organizer', 'contact_phone', 'published']) + [
                    'starts_at' => $c->starts_at->format('Y-m-d\TH:i'),
                    'ends_at' => $c->ends_at?->format('Y-m-d\TH:i'),
                    'label' => $c->starts_at->format('j M Y, g:i A'),
                    'registered' => $c->registered,
                    'attended' => $c->attended,
                    'upcoming' => $c->starts_at->isFuture(),
                ]),
            'selected' => $selected,
            'registrations' => $selected ? CampRegistration::with('user.donorProfile')->where('camp_id', $selected)->orderBy('status')->get()->map(fn ($r) => [
                'user_id' => $r->user_id,
                'name' => $r->user->displayName(),
                'phone' => $r->user->phone,
                'batch' => $r->user->batch,
                'group' => $r->user->donorProfile?->blood_group,
                'status' => $r->status,
            ]) : [],
            'districts' => Districts::forSelect(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $c = Camp::create($this->data($request));
        AuditLog::record('camp.create', $c, ['title' => $c->title]);

        return redirect()->route('admin.camps', ['camp' => $c->id])->with('success', 'ক্যাম্প যোগ হয়েছে। / Camp added.');
    }

    public function update(Request $request, Camp $camp): RedirectResponse
    {
        $camp->update($this->data($request));
        AuditLog::record('camp.update', $camp, ['title' => $camp->title]);

        return back()->with('success', 'সংরক্ষিত। / Saved.');
    }

    public function destroy(Camp $camp): RedirectResponse
    {
        AuditLog::record('camp.delete', $camp, ['title' => $camp->title]);
        $camp->delete();

        return redirect()->route('admin.camps')->with('success', 'মুছে ফেলা হয়েছে। / Deleted.');
    }

    /** Mark a registration attended: a camp donation goes on record and the 120-day clock restarts. */
    public function attendance(Request $request, Camp $camp): RedirectResponse
    {
        $data = $request->validate(['user_id' => ['required', 'integer'], 'status' => ['required', Rule::in(['registered', 'attended', 'cancelled'])]]);
        $reg = CampRegistration::where('camp_id', $camp->id)->where('user_id', $data['user_id'])->firstOrFail();
        $reg->update(['status' => $data['status']]);
        if ($data['status'] === 'attended') {
            Donation::firstOrCreate(['user_id' => $reg->user_id, 'camp_id' => $camp->id], [
                'donated_on' => $camp->starts_at->toDateString(), 'source' => 'camp', 'place' => $camp->venue, 'confirmed_by' => $request->user()->id,
            ]);
        } else {
            Donation::where('user_id', $reg->user_id)->where('camp_id', $camp->id)->where('source', 'camp')->delete();
        }
        $reg->user->donorProfile?->refreshLastDonated();
        AuditLog::record('camp.attendance', $camp, ['user' => $reg->user_id, 'status' => $data['status']]);

        return back()->with('success', 'আপডেট হয়েছে। / Updated.');
    }

    public function export(Camp $camp): StreamedResponse
    {
        AuditLog::record('camp.export', $camp);
        $rows = CampRegistration::with('user.donorProfile')->where('camp_id', $camp->id)->get();

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, ['Name', 'Phone', 'Batch', 'Group', 'Status']);
            foreach ($rows as $r) {
                fputcsv($out, [$r->user->displayName(), $r->user->phone, $r->user->batch, $r->user->donorProfile?->blood_group, $r->status]);
            }
            fclose($out);
        }, 'camp-'.$camp->id.'-registrations.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    private function data(Request $request): array
    {
        $d = $request->validate([
            'title' => ['required', 'string', 'max:150'],
            'title_bn' => ['nullable', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:2000'],
            'venue' => ['required', 'string', 'max:200'],
            'district' => ['required', Rule::in(array_keys(Districts::all()))],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['nullable', 'date', 'after:starts_at'],
            'capacity' => ['nullable', 'integer', 'between:1,5000'],
            'organizer' => ['nullable', 'string', 'max:150'],
            'contact_phone' => ['nullable', 'string', 'max:20'],
            'published' => ['boolean'],
        ]);
        $d['contact_phone'] = ! empty($d['contact_phone']) ? Blood::normalizePhone($d['contact_phone']) : null;

        return $d;
    }
}
