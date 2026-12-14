<?php

use App\Models\DonorProfile;
use App\Models\User;
use App\Services\Sms;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\FakeSms;
use Tests\TestCase;

pest()->extend(TestCase::class)->use(RefreshDatabase::class)->in('Feature');
// Deploy tests run schema changes (renames), which MySQL cannot roll back: no RefreshDatabase.
pest()->extend(TestCase::class)->in('Deploy');

/** Every test gets a fake SMS gateway that remembers what was sent. */
function sms(): FakeSms
{
    return app(Sms::class);
}

/** A listed, verified, ready donor (overrides for user and profile fields). */
function donor(array $profile = [], array $user = []): User
{
    static $n = 0;
    $n++;
    $u = User::create($user + [
        'phone' => sprintf('01888%06d', $n),
        'name' => "Donor $n",
        'batch' => 2010,
        'source' => 'signup',
        'phone_verified_at' => now(),
    ]);
    DonorProfile::create($profile + [
        'user_id' => $u->id,
        'blood_group' => 'O+',
        'district' => 'chattogram',
        'area' => 'Sitakunda',
        'verified_at' => now(),
    ]);

    return $u->fresh('donorProfile');
}

function person(array $attrs = []): User
{
    static $n = 0;
    $n++;

    return User::create($attrs + ['phone' => sprintf('01777%06d', $n), 'name' => "Person $n", 'source' => 'signup', 'phone_verified_at' => now()]);
}

function requestData(array $over = []): array
{
    return $over + [
        'patient_group' => 'O+',
        'component' => 'whole',
        'urgency' => 'urgent',
        'units' => 1,
        'hospital' => 'Chattogram Medical College Hospital',
        'district' => 'chattogram',
        'needed_by' => today()->toDateString(),
        'contact_name' => 'Rahim',
        'contact_phone' => '01711000001',
    ];
}
