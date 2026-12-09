<?php

namespace App\Http\Controllers;

use App\Models\Camp;
use App\Models\CampRegistration;
use App\Support\Districts;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CampController extends Controller
{
    public function index(): Response
    {
        $present = fn (Camp $c) => $this->present($c);

        return Inertia::render('camps/index', [
            'upcoming' => Camp::where('published', true)->where('starts_at', '>=', now()->subHours(6))->withCount(['registrations as registered' => fn ($q) => $q->where('status', '!=', 'cancelled')])->orderBy('starts_at')->get()->map($present),
            'past' => Camp::where('published', true)->where('starts_at', '<', now()->subHours(6))->withCount(['registrations as registered' => fn ($q) => $q->where('status', 'attended')])->latest('starts_at')->limit(6)->get()->map($present),
        ]);
    }

    public function show(Request $request, Camp $camp): Response
    {
        abort_unless($camp->published, 404);
        $camp->loadCount(['registrations as registered' => fn ($q) => $q->where('status', '!=', 'cancelled')]);
        $mine = $request->user() ? CampRegistration::where('camp_id', $camp->id)->where('user_id', $request->user()->id)->value('status') : null;

        return Inertia::render('camps/show', [
            'camp' => $this->present($camp) + ['description' => $camp->description, 'contact_phone' => $camp->contact_phone],
            'myStatus' => $mine,
        ]);
    }

    public function register(Request $request, Camp $camp): RedirectResponse
    {
        abort_unless($camp->published && $camp->starts_at->isFuture(), 404);
        $camp->loadCount(['registrations as registered' => fn ($q) => $q->where('status', '!=', 'cancelled')]);
        $existing = CampRegistration::where('camp_id', $camp->id)->where('user_id', $request->user()->id)->first();
        if (! $existing && $camp->capacity && $camp->registered >= $camp->capacity) {
            return back()->with('error', 'দুঃখিত, সিট পূর্ণ। / Sorry, the camp is full.');
        }
        CampRegistration::updateOrCreate(['camp_id' => $camp->id, 'user_id' => $request->user()->id], ['status' => 'registered']);

        return back()->with('success', 'নিবন্ধন হয়েছে! আগের দিন এসএমএস রিমাইন্ডার পাবেন। / Registered! You will get an SMS reminder.');
    }

    public function cancel(Request $request, Camp $camp): RedirectResponse
    {
        CampRegistration::where('camp_id', $camp->id)->where('user_id', $request->user()->id)->where('status', 'registered')->update(['status' => 'cancelled']);

        return back()->with('success', 'নিবন্ধন বাতিল হয়েছে। / Registration cancelled.');
    }

    private function present(Camp $c): array
    {
        return [
            'id' => $c->id,
            'title' => $c->title,
            'title_bn' => $c->title_bn,
            'venue' => $c->venue,
            'district_name' => Districts::name($c->district),
            'date' => $c->starts_at->format('j M Y'),
            'day' => $c->starts_at->format('j'),
            'month' => $c->starts_at->format('M'),
            'time' => $c->starts_at->format('g:i A').($c->ends_at ? ' – '.$c->ends_at->format('g:i A') : ''),
            'organizer' => $c->organizer,
            'capacity' => $c->capacity,
            'registered' => (int) ($c->registered ?? 0),
            'upcoming' => $c->starts_at->isFuture(),
        ];
    }
}
