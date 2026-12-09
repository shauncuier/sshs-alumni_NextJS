<?php

namespace App\Console\Commands;

use App\Models\DonorProfile;
use App\Models\User;
use App\Support\Blood;
use App\Support\Districts;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * Copies alumni members with a blood group and a phone from the "members" connection
 * (TiDB standby on the server, sshs_dev locally) into users + donor_profiles.
 * Read-only on the member side: only SELECT runs there.
 */
#[Signature('members:sync {--dry-run : Show counts without saving}')]
#[Description('Copy verified alumni members with a blood group into the donor list')]
class SyncMembers extends Command
{
    public function handle(): int
    {
        try {
            $rows = DB::connection('members')->select(
                "SELECT p.id, p.fullName, p.fullNameBn, p.sscBatch, p.bloodGroup, p.locationCity, p.phone, u.email
                 FROM AlumniProfile p JOIN `User` u ON u.id = p.userId
                 WHERE p.verificationStatus = 'VERIFIED' AND u.disabledAt IS NULL
                   AND p.bloodGroup IS NOT NULL AND p.bloodGroup <> '' AND p.phone IS NOT NULL AND p.phone <> ''
                   AND (p.locationCountry IS NULL OR p.locationCountry = '' OR p.locationCountry LIKE 'Bangla%' OR p.locationCountry = 'BD')"
            );
        } catch (Throwable $e) {
            $this->error('Member database unavailable: '.$e->getMessage());
            report($e);

            return self::FAILURE;
        }

        $seen = [];
        $created = $updated = $skipped = 0;
        foreach ($rows as $m) {
            $group = Blood::normalizeGroup($m->bloodGroup);
            $phone = Blood::normalizePhone($m->phone);
            if (! $group || ! $phone || isset($seen[$phone])) {
                $skipped++;

                continue;
            }
            $seen[$phone] = $m->id;
            if ($this->option('dry-run')) {
                continue;
            }

            DB::transaction(function () use ($m, $group, $phone, &$created, &$updated) {
                $user = User::where('member_id', $m->id)->first()
                    ?? User::where('phone', $phone)->first()
                    ?? new User(['source' => 'member']);
                $isNew = ! $user->exists;

                $user->member_id = $m->id;
                $user->source = 'member';
                $user->name = trim((string) $m->fullName) ?: 'Member';
                $user->name_bn = trim((string) $m->fullNameBn) ?: null;
                $user->batch = (int) $m->sscBatch ?: null;
                if ($user->phone !== $phone && ! User::where('phone', $phone)->whereKeyNot($user->id ?? 0)->exists()) {
                    $user->phone = $phone;
                }
                $email = filter_var(trim((string) $m->email), FILTER_VALIDATE_EMAIL) ? strtolower(trim($m->email)) : null;
                if ($email && $user->email !== $email && ! User::where('email', $email)->whereKeyNot($user->id ?? 0)->exists()) {
                    $user->email = $email;
                }
                $user->save();

                $profile = $user->donorProfile ?? new DonorProfile(['user_id' => $user->id, 'verified_at' => now()]);
                $profile->blood_group = $group;
                $profile->district = Districts::fromCity($m->locationCity);
                $profile->area = trim((string) $m->locationCity) ?: null;
                $profile->member_active = true;
                $profile->verified_at ??= now();
                $profile->synced_at = now();
                $profile->save();

                $isNew ? $created++ : $updated++;
            });
        }

        $deactivated = 0;
        if (! $this->option('dry-run')) {
            $active = DonorProfile::where('member_active', true)->whereHas('user', fn ($q) => $q->where('source', 'member'))->count();
            // A near-empty read is a broken standby, not everyone leaving: keep the list.
            if (count($seen) >= max(1, (int) floor($active * 0.5))) {
                $deactivated = DonorProfile::where('member_active', true)
                    ->whereHas('user', fn ($q) => $q->where('source', 'member')->whereNotIn('member_id', array_values($seen)))
                    ->update(['member_active' => false]);
            } else {
                $this->warn('Read '.count($seen)." members but $active are active: not deactivating anyone.");
            }
        }

        $this->info(sprintf('Members read %d, created %d, updated %d, skipped %d, deactivated %d', count($rows), $created, $updated, $skipped, $deactivated));

        return self::SUCCESS;
    }
}
