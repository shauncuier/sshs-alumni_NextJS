<?php

namespace App\Services;

use App\Models\BloodRequest;
use App\Models\Donation;
use App\Models\DonorProfile;
use App\Models\RequestResponse;
use App\Models\User;
use App\Support\Districts;
use Illuminate\Support\Facades\DB;

/** Creating requests and moving them through open → matched → fulfilled. */
class RequestManager
{
    public function __construct(private RequestDispatcher $dispatcher, private Sms $sms) {}

    public function create(array $data, User $requester, string $ipHash): BloodRequest
    {
        $r = BloodRequest::create([
            'code' => BloodRequest::newCode(),
            'requester_id' => $requester->id,
            'patient_name' => $data['patient_name'] ?? null,
            'patient_group' => $data['patient_group'],
            'component' => $data['component'] ?? 'whole',
            'urgency' => $data['urgency'] ?? 'urgent',
            'units' => (int) $data['units'],
            'hospital' => $data['hospital'],
            'bank_id' => $data['bank_id'] ?? null,
            'district' => $data['district'],
            'needed_by' => $data['needed_by'],
            'contact_name' => $data['contact_name'],
            'contact_phone' => $data['contact_phone'],
            'relationship' => $data['relationship'] ?? null,
            'alt_phone' => $data['alt_phone'] ?? null,
            'note' => $data['note'] ?? null,
            'target_user_id' => $data['target_user_id'] ?? null,
            'ip_hash' => $ipHash,
        ]);

        // Texts go out after the page has been sent, so the person asking never waits on the gateway.
        app()->terminating(function () use ($r) {
            $told = $this->dispatcher->dispatch($r->fresh());
            $target = $r->target_user_id ? User::find($r->target_user_id) : null;
            $this->dispatcher->tellAdmin('New request: '.$r->patient_group.' at '.$r->hospital, [
                $r->reference().', '.($r->urgency === 'critical' ? 'CRITICAL, ' : '').$r->units.' bag(s) of '.str_replace('_', ' ', $r->component).', '.Districts::english($r->district).', needed by '.$r->needed_by->format('j M'),
                'Contact: '.$r->contact_name.' '.$r->contact_phone,
                $target ? 'Sent only to '.$target->name.($target->batch ? ' (SSC '.$target->batch.')' : '') : "Donors told: $told",
            ], $r);
        });

        return $r;
    }

    /** A donor answers. Returns the response. */
    public function respond(BloodRequest $r, User $donor, string $status): RequestResponse
    {
        return DB::transaction(function () use ($r, $donor, $status) {
            $existing = RequestResponse::where('request_id', $r->id)->where('user_id', $donor->id)->lockForUpdate()->first();
            $wasYes = in_array($existing?->status, ['can_donate', 'donated'], true);
            $resp = RequestResponse::updateOrCreate(['request_id' => $r->id, 'user_id' => $donor->id], ['status' => $status]);

            if ($status === 'can_donate' && ! $wasYes) {
                if ($r->status === 'open') {
                    $r->update(['status' => 'matched']);
                }
                $this->sms->send($r->contact_phone, SmsText::matched($r, $donor), 'matched');
            }
            if ($status === 'donated') {
                $this->recordDonation($r, $donor);
            }
            if ($status === 'withdrawn' && $r->status === 'matched'
                && ! $r->responses()->whereIn('status', ['can_donate', 'donated'])->exists()) {
                $r->update(['status' => 'open']);
            }

            return $resp;
        });
    }

    /** One bag given by $donor for this request: donation on record, 120-day clock restarts. */
    public function recordDonation(BloodRequest $r, User $donor, ?User $confirmedBy = null): void
    {
        if (! Donation::where('user_id', $donor->id)->where('request_id', $r->id)->exists()) {
            Donation::create([
                'user_id' => $donor->id,
                'donated_on' => today(),
                'source' => 'request',
                'request_id' => $r->id,
                'place' => $r->hospital,
                'confirmed_by' => $confirmedBy?->id,
            ]);
            DonorProfile::where('user_id', $donor->id)->first()?->refreshLastDonated();
            RequestResponse::updateOrCreate(['request_id' => $r->id, 'user_id' => $donor->id], ['status' => 'donated']);
            $this->setReceived($r, min($r->units, $r->units_received + 1));
        }
    }

    public function setReceived(BloodRequest $r, int $units): void
    {
        $units = max(0, min($r->units, $units));
        $r->units_received = $units;
        if ($units >= $r->units && $r->isActive()) {
            $r->status = 'fulfilled';
            $r->closed_at = now();
        }
        $r->save();
    }

    public function close(BloodRequest $r, string $status): void
    {
        $r->update(['status' => $status, 'closed_at' => now()]);
    }
}
