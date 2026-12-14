<?php

namespace App\Support;

use App\Models\BloodRequest;
use App\Models\DonorProfile;
use Carbon\CarbonImmutable;

/** Shapes models into the small arrays pages receive. Never includes phone numbers or emails. */
final class Present
{
    public static function donor(DonorProfile $p, ?int $donations = null): array
    {
        $u = $p->user;
        $next = $p->nextEligibleDate();

        return [
            'id' => $u->id,
            'name' => $u->name,
            'name_bn' => $u->name_bn,
            'batch' => $u->batch,
            'group' => $p->blood_group,
            'place' => $p->place(),
            'is_member' => $u->isMember(),
            'ready' => $p->isReady(),
            'next_date' => $next?->format('j M'),
            'donations' => $donations ?? (int) ($p->donations_count ?? 0),
        ];
    }

    public static function request(BloodRequest $r): array
    {
        $today = CarbonImmutable::today();
        $days = (int) $today->diffInDays($r->needed_by, false);

        return [
            'code' => $r->code,
            'ref' => $r->reference(),
            'component' => $r->component,
            'urgency' => $r->urgency,
            'group' => $r->patient_group,
            'units' => $r->units,
            'units_received' => $r->units_received,
            'hospital' => $r->hospital,
            'district' => $r->district,
            'district_name' => Districts::bangla($r->district),
            'needed_by' => $r->needed_by->toDateString(),
            'needed_by_label' => match (true) {
                $days < 0 => $r->needed_by->format('j M'),
                $days === 0 => 'আজ',
                $days === 1 => 'আগামীকাল',
                default => $r->needed_by->format('j M'),
            },
            'urgent' => $r->isActive() && ($days <= 1 || $r->urgency === 'critical'),
            'status' => $r->status,
            'responders' => (int) ($r->yes_count ?? 0),
            'created_ago' => $r->created_at?->locale('bn')->diffForHumans() ?? '',
            'targeted' => $r->target_user_id !== null,
        ];
    }
}
