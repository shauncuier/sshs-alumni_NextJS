<?php

namespace App\Services;

use App\Mail\AdminNoticeMail;
use App\Mail\DonorRequestMail;
use App\Models\BloodRequest;
use App\Models\DonorProfile;
use App\Models\RequestNotification;
use App\Models\Setting;
use App\Models\User;
use App\Support\Blood;
use App\Support\Districts;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

/**
 * Tells donors about a request: round 0 = same district, same group first;
 * later rounds (escalation) = more donors in the district, then the whole division.
 */
class RequestDispatcher
{
    public function __construct(private Sms $sms) {}

    /** Ready donors who can give to this patient and were not told yet, best first. */
    public function candidates(BloodRequest $r, int $round): Collection
    {
        $districts = $round >= 2 ? Districts::sameDivision($r->district) : [$r->district];
        $already = $r->notifications()->pluck('user_id');
        $groups = Blood::compatibleDonorGroups($r->patient_group);

        return DonorProfile::ready()->with('user')
            ->whereIn('blood_group', $groups)
            ->whereIn('district', $districts ?: [$r->district])
            ->whereNotIn('user_id', $already)
            ->when($r->requester_id, fn ($q) => $q->where('user_id', '!=', $r->requester_id))
            ->get()
            ->sortBy(fn (DonorProfile $p) => [
                $p->district === $r->district ? 0 : 1,
                $p->blood_group === $r->patient_group ? 0 : 1,
                $p->last_donated?->timestamp ?? 0,
            ])
            ->values();
    }

    /** Notifies the next batch; returns how many donors were told. */
    public function dispatch(BloodRequest $r, int $round = 0): int
    {
        if (! $r->isActive()) {
            return 0;
        }
        if ($r->target_user_id) {
            $target = User::with('donorProfile')->find($r->target_user_id);

            return $target && $round === 0 && ! $r->notifications()->where('user_id', $target->id)->exists()
                ? $this->notify($r, collect([$target]), $round)
                : 0;
        }

        $limit = max(1, Setting::int('sms_per_request'));
        $batch = $this->candidates($r, $round)->take($limit)->map(fn (DonorProfile $p) => $p->user);

        return $this->notify($r, $batch, $round);
    }

    /** @param Collection<int, User> $users */
    private function notify(BloodRequest $r, Collection $users, int $round): int
    {
        $texted = 0;
        foreach ($users as $user) {
            $n = RequestNotification::create([
                'request_id' => $r->id,
                'user_id' => $user->id,
                'token' => $this->token(),
                'round' => $round,
            ]);
            $url = route('requests.show', ['bloodRequest' => $r->code, 'token' => $n->token]);
            $sms = $this->sms->send($user->phone, SmsText::request($r, $n->token), 'request') > 0;
            $mail = false;
            if ($user->email) {
                try {
                    Mail::to($user->email)->send(new DonorRequestMail($r, $user, $url));
                    $mail = true;
                } catch (Throwable $e) {
                    Log::warning('blood: request mail failed: '.$e->getMessage());
                }
            }
            $n->update(['by_sms' => $sms, 'by_email' => $mail]);
            $texted += (int) $sms;
        }
        $r->increment('notified_count', $users->count());
        $r->increment('texted_count', $texted);

        return $users->count();
    }

    /** Copy to the association mailbox. */
    public function tellAdmin(string $title, array $lines, ?BloodRequest $r = null): void
    {
        try {
            Mail::to(config('blood.admin_email'))->send(new AdminNoticeMail($title, $lines, $r ? route('requests.show', $r->code) : null));
        } catch (Throwable $e) {
            Log::warning('blood: admin mail failed: '.$e->getMessage());
        }
    }

    private function token(): string
    {
        do {
            $t = BloodRequest::newToken();
        } while (RequestNotification::where('token', $t)->exists());

        return $t;
    }
}
