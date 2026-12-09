<?php

namespace App\Console\Commands;

use App\Models\BloodRequest;
use App\Models\Donation;
use App\Models\DonorProfile;
use App\Models\Setting;
use App\Models\User;
use App\Support\Blood;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Copies the old plain-PHP app's data (legacy_donors, legacy_member_prefs, legacy_blood_requests)
 * into the new tables. Run members:sync first so member preferences find their users. Sends nothing.
 */
#[Signature('blood:import-legacy {--force : Run again even if it already ran}')]
#[Description('Import donors, member choices and requests from the old blood app')]
class ImportLegacy extends Command
{
    public function handle(): int
    {
        if (Setting::get('legacy_imported_at') && ! $this->option('force')) {
            $this->warn('Already imported at '.Setting::get('legacy_imported_at').'. Use --force to run again.');

            return self::SUCCESS;
        }

        $donorUsers = [];
        $counts = ['donors' => 0, 'prefs' => 0, 'requests' => 0];

        DB::transaction(function () use (&$donorUsers, &$counts) {
            if (Schema::hasTable('legacy_donors')) {
                foreach (DB::table('legacy_donors')->orderBy('id')->get() as $d) {
                    $phone = Blood::normalizePhone($d->phone);
                    $group = Blood::normalizeGroup($d->blood_group);
                    if (! $phone || ! $group) {
                        continue;
                    }
                    $user = User::where('phone', $phone)->first();
                    if (! $user) {
                        $email = strtolower(trim($d->email));
                        $user = User::create([
                            'phone' => $phone,
                            'email' => User::where('email', $email)->exists() ? null : $email,
                            'name' => $d->name,
                            'batch' => $d->batch ?: null,
                            'source' => 'signup',
                            'email_verified_at' => $d->verified_at,
                        ]);
                    }
                    $donorUsers[$d->id] = $user->id;
                    if (! $user->donorProfile) {
                        DonorProfile::create([
                            'user_id' => $user->id,
                            'blood_group' => $group,
                            'district' => $d->district,
                            'area' => $d->area,
                            'available' => (bool) $d->available,
                            'last_donated' => $d->last_donated,
                            'verified_at' => $d->verified_at,
                        ]);
                    }
                    $this->legacyDonation($user->id, $d->last_donated);
                    $counts['donors']++;
                }
            }

            if (Schema::hasTable('legacy_member_prefs')) {
                foreach (DB::table('legacy_member_prefs')->get() as $p) {
                    $user = User::where('member_id', $p->member_id)->first();
                    if (! $user?->donorProfile) {
                        continue;
                    }
                    $user->donorProfile->update([
                        'available' => (bool) $p->available,
                        'opted_out' => (bool) $p->opted_out,
                        'last_donated' => $p->last_donated,
                    ]);
                    $this->legacyDonation($user->id, $p->last_donated);
                    $counts['prefs']++;
                }
            }

            if (Schema::hasTable('legacy_blood_requests')) {
                foreach (DB::table('legacy_blood_requests')->orderBy('id')->get() as $r) {
                    $phone = Blood::normalizePhone($r->contact_phone);
                    if (! $phone || ! Blood::isGroup($r->blood_group)) {
                        continue;
                    }
                    $target = null;
                    if ($r->target && str_starts_with($r->target, 'd')) {
                        $target = $donorUsers[(int) substr($r->target, 1)] ?? null;
                    } elseif ($r->target && str_starts_with($r->target, 'm')) {
                        $target = User::where('member_id', substr($r->target, 1))->value('id');
                    }
                    $past = $r->needed_by < now()->toDateString();
                    BloodRequest::create([
                        'code' => BloodRequest::newCode(),
                        'requester_id' => User::where('phone', $phone)->value('id'),
                        'patient_group' => $r->blood_group,
                        'units' => max(1, (int) $r->units),
                        'hospital' => $r->hospital,
                        'district' => $r->district,
                        'needed_by' => $r->needed_by,
                        'contact_name' => $r->contact_name,
                        'contact_phone' => $phone,
                        'note' => $r->note ?: null,
                        'target_user_id' => $target,
                        'status' => $past ? 'expired' : ($r->status === 'open' ? 'open' : 'closed'),
                        // The old app already texted donors: never escalate (re-text) these.
                        'escalation_level' => (int) config('blood.requests.max_escalations', 2) + 1,
                        'last_escalated_at' => $r->created_at,
                        'notified_count' => $r->notified,
                        'texted_count' => $r->texted,
                        'ip_hash' => $r->ip_hash,
                        'closed_at' => $past ? $r->needed_by : null,
                        'created_at' => $r->created_at,
                        'updated_at' => $r->created_at,
                    ]);
                    $counts['requests']++;
                }
            }

            Setting::put('legacy_imported_at', now()->toDateTimeString());
        });

        $this->info(sprintf('Imported %d sign-up donors, %d member choices, %d requests.', $counts['donors'], $counts['prefs'], $counts['requests']));

        return self::SUCCESS;
    }

    private function legacyDonation(int $userId, ?string $date): void
    {
        if ($date && ! Donation::where('user_id', $userId)->where('donated_on', $date)->exists()) {
            Donation::create(['user_id' => $userId, 'donated_on' => $date, 'source' => 'legacy']);
        }
    }
}
