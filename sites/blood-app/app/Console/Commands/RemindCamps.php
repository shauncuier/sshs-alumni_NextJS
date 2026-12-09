<?php

namespace App\Console\Commands;

use App\Models\Camp;
use App\Services\Sms;
use App\Services\SmsText;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('camps:remind')]
#[Description('SMS reminder to people registered for a camp in the next 24 hours')]
class RemindCamps extends Command
{
    public function handle(Sms $sms): int
    {
        $camps = Camp::where('published', true)->whereNull('reminded_at')
            ->whereBetween('starts_at', [now()->addHours(12), now()->addHours(30)])->get();
        foreach ($camps as $camp) {
            $phones = $camp->registrations()->where('status', 'registered')->with('user')->get()->pluck('user.phone')->filter()->all();
            $sent = $phones ? $sms->send($phones, SmsText::campReminder($camp->title, $camp->starts_at, $camp->venue), 'camp') : 0;
            $camp->update(['reminded_at' => now()]);
            $this->line("Reminded $sent for camp {$camp->id}");
        }

        return self::SUCCESS;
    }
}
