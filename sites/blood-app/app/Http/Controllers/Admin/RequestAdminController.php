<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\BloodRequest;
use App\Services\RequestDispatcher;
use App\Support\Present;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class RequestAdminController extends Controller
{
    public function index(Request $request): Response
    {
        $status = in_array($request->query('status'), ['active', 'reported', 'fulfilled', 'expired', 'closed', 'cancelled', 'all'], true) ? $request->query('status') : 'active';
        $q = trim((string) $request->query('q'));
        $code = $q !== '' ? BloodRequest::codeFromReference($q) : null;
        $openReports = fn ($x) => $x->whereNull('resolved_at');
        $page = BloodRequest::with(['requester', 'reports' => fn ($x) => $x->whereNull('resolved_at')->latest()])
            ->withCount(['responses as yes_count' => fn ($x) => $x->whereIn('status', ['can_donate', 'donated'])])
            ->when($status === 'active', fn ($w) => $w->active())
            ->when($status === 'reported', fn ($w) => $w->whereHas('reports', $openReports))
            ->when(! in_array($status, ['active', 'reported', 'all'], true), fn ($w) => $w->where('status', $status))
            ->when($q !== '', fn ($w) => $w->where(fn ($x) => $x->where('code', $code ?? $q)->orWhere('hospital', 'like', "%$q%")->orWhere('contact_phone', 'like', "%$q%")->orWhere('contact_name', 'like', "%$q%")))
            ->latest()->paginate(30)->withQueryString();

        return Inertia::render('admin/requests', [
            'filters' => ['status' => $status, 'q' => $q],
            'reportedCount' => BloodRequest::whereHas('reports', $openReports)->count(),
            'requests' => [
                'data' => collect($page->items())->map(fn (BloodRequest $r) => Present::request($r) + [
                    'contact_name' => $r->contact_name,
                    'contact_phone' => $r->contact_phone,
                    'patient_name' => $r->patient_name,
                    'relationship' => $r->relationship,
                    'alt_phone' => $r->alt_phone,
                    'reports' => $r->reports->map(fn ($x) => ['reason' => $x->reason, 'note' => $x->note, 'at' => $x->created_at->format('j M, g:i A')]),
                    'notified' => $r->notified_count,
                    'texted' => $r->texted_count,
                    'escalation_level' => $r->escalation_level,
                    'created_at' => $r->created_at->format('j M, g:i A'),
                ]),
                'current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total(),
                'prev_page_url' => $page->previousPageUrl(), 'next_page_url' => $page->nextPageUrl(),
            ],
        ]);
    }

    public function update(Request $request, BloodRequest $bloodRequest, RequestDispatcher $dispatcher): RedirectResponse
    {
        $data = $request->validate(['action' => ['required', Rule::in(['fulfilled', 'closed', 'cancelled', 'reopen', 'notify_more', 'resolve_reports'])]]);
        $r = $bloodRequest;
        $msg = 'আপডেট হয়েছে।';
        switch ($data['action']) {
            case 'reopen':
                abort_if($r->needed_by->isPast() && ! $r->needed_by->isToday(), 422, 'Needed-by date has passed.');
                $r->update(['status' => 'open', 'closed_at' => null]);
                break;
            case 'resolve_reports':
                $r->reports()->whereNull('resolved_at')->update(['resolved_at' => now()]);
                $msg = 'রিপোর্ট নিষ্পত্তি হয়েছে।';
                break;
            case 'notify_more':
                abort_unless($r->isActive(), 409);
                $told = $dispatcher->dispatch($r, max(1, $r->escalation_level + 1));
                $r->update(['escalation_level' => $r->escalation_level + 1, 'last_escalated_at' => now()]);
                $msg = "আরও {$told} জনকে জানানো হয়েছে।";
                break;
            default:
                $r->update(['status' => $data['action'], 'closed_at' => now(), 'units_received' => $data['action'] === 'fulfilled' ? $r->units : $r->units_received]);
        }
        AuditLog::record('request.'.$data['action'], $r, ['code' => $r->code]);

        return back()->with('success', $msg);
    }
}
