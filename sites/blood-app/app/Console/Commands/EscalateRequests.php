<?php

namespace App\Console\Commands;

use App\Models\BloodRequest;
use App\Models\Setting;
use App\Services\RequestDispatcher;
use App\Services\Sms;
use App\Services\SmsText;
use App\Support\Districts;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

/**
 * Every few minutes: open requests nobody said yes to get the next batch of donors
 * (more in the district, then the division, then the admin is told); past requests expire.
 */
#[Signature('requests:tick')]
#[Description('Escalate unanswered requests and expire old ones')]
class EscalateRequests extends Command
{
    public function handle(RequestDispatcher $dispatcher, Sms $sms): int
    {
        $after = max(5, Setting::int('escalate_after_minutes'));
        $max = (int) config('blood.requests.max_escalations', 2);

        $due = BloodRequest::where('status', 'open')->whereNull('target_user_id')
            ->where('needed_by', '>=', today())
            ->whereDoesntHave('responses', fn ($q) => $q->whereIn('status', ['can_donate', 'donated']))
            ->where(fn ($q) => $q->where(fn ($w) => $w->whereNull('last_escalated_at')->where('created_at', '<=', now()->subMinutes($after)))
                ->orWhere('last_escalated_at', '<=', now()->subMinutes($after)))
            ->where('escalation_level', '<=', $max)
            ->get();

        foreach ($due as $r) {
            $level = $r->escalation_level + 1;
            $told = $level <= $max ? $dispatcher->dispatch($r, $level) : 0;
            $r->update(['escalation_level' => $level, 'last_escalated_at' => now()]);
            if ($told === 0 && $level > $max - 1) {
                $dispatcher->tellAdmin('No donor yet: '.$r->patient_group.' at '.$r->hospital, [
                    'Code '.$r->code.', '.$r->units.' bag(s), '.Districts::english($r->district).', needed by '.$r->needed_by->format('j M'),
                    'Contact: '.$r->contact_name.' '.$r->contact_phone,
                    'All matching donors have been told. Please help by phone.',
                ], $r);
                $r->update(['escalation_level' => $max + 1]);
            }
            $this->line("Escalated {$r->code} to level $level ($told told)");
        }

        // A day after the needed-by date: expire, and ask the family if they got blood.
        $old = BloodRequest::active()->where('needed_by', '<', today()->subDay())->get();
        foreach ($old as $r) {
            $r->update(['status' => 'expired', 'closed_at' => now()]);
            $sms->send($r->contact_phone, SmsText::closing($r), 'closing');
        }

        $this->info('Escalated '.$due->count().', expired '.$old->count().'.');

        return self::SUCCESS;
    }
}
