<?php

use App\Models\BloodRequest;
use App\Models\Donation;
use App\Models\RequestNotification;
use App\Models\Setting;
use Inertia\Testing\AssertableInertia as Assert;

it('texts only ready, same-group, listed donors in the district', function () {
    $match = donor(['blood_group' => 'O+']);
    $otherMatch = donor(['blood_group' => 'O+']);
    $otherGroup = donor(['blood_group' => 'O-']); // could give to O+, but only the same group is asked
    $wrongGroup = donor(['blood_group' => 'A+']);
    $otherDistrict = donor(['district' => 'dhaka']);
    $resting = donor(['last_donated' => today()->subDays(30)]);
    $paused = donor(['available' => false]);
    $out = donor(['opted_out' => true]);
    $unverified = donor(['verified_at' => null]);
    $asker = person();

    $this->actingAs($asker)->post('/requests', requestData(['contact_phone' => $asker->phone]))->assertRedirect();
    $r = BloodRequest::first();

    $told = RequestNotification::where('request_id', $r->id)->pluck('user_id')->all();
    expect($told)->toEqualCanonicalizing([$match->id, $otherMatch->id]);
    foreach ([$otherGroup, $wrongGroup, $otherDistrict, $resting, $paused, $out, $unverified] as $u) {
        expect(sms()->to($u->phone))->toBeEmpty();
    }
    expect(sms()->to($match->phone, 'request')[0]['message'])->toContain('/r/'.$r->code.'/');
    expect($r->fresh()->notified_count)->toBe(2);
});

it('makes a guest confirm the contact number before anyone is texted', function () {
    $d = donor();
    $this->post('/requests', requestData())->assertRedirect(route('requests.create'));
    expect(BloodRequest::count())->toBe(0)->and(sms()->to($d->phone))->toBeEmpty();

    $code = sms()->lastCode('01711000001');
    $this->post('/requests/confirm', ['code' => $code === '999999' ? '888888' : '999999'])->assertSessionHasErrors('code');
    $this->post('/requests/confirm', ['code' => $code])->assertRedirect();

    $r = BloodRequest::firstOrFail();
    expect($r->requester->phone)->toBe('01711000001')
        ->and(sms()->to($d->phone, 'request'))->toHaveCount(1);
    $this->assertAuthenticatedAs($r->requester);
});

it('shows the family number to a donor only after they say yes, and tells the family', function () {
    $d = donor();
    $asker = person();
    $this->actingAs($asker)->post('/requests', requestData(['contact_phone' => $asker->phone]));
    auth()->logout();
    $r = BloodRequest::first();
    $token = RequestNotification::where('user_id', $d->id)->value('token');

    $this->get("/r/{$r->code}/$token")->assertInertia(fn (Assert $p) => $p->component('requests/show')
        ->where('viewer', 'donor')->where('request.contact_phone', null));
    $this->get("/r/{$r->code}/$token")->assertDontSee($asker->phone);

    $this->post("/r/{$r->code}/respond", ['status' => 'can_donate', 'token' => $token])->assertRedirect();
    expect($r->fresh()->status)->toBe('matched');
    expect(sms()->to($asker->phone, 'matched')[0]['message'])->toContain($d->phone);

    $this->get("/r/{$r->code}/$token")->assertInertia(fn (Assert $p) => $p->where('request.contact_phone', $asker->phone));
});

it('never puts donor phone numbers in public pages', function () {
    $d = donor();
    $asker = person();
    $this->actingAs($asker)->post('/requests', requestData(['contact_phone' => $asker->phone]));
    $r = BloodRequest::first();
    $token = RequestNotification::where('user_id', $d->id)->value('token');
    $this->post("/r/{$r->code}/respond", ['status' => 'can_donate', 'token' => $token]);
    auth()->logout();

    foreach (['/', '/donors', '/donors?group=O%2B', '/requests', "/r/{$r->code}", '/leaderboard'] as $url) {
        $this->get($url)->assertOk()->assertDontSee($d->phone)->assertDontSee('01711000001');
    }
});

it('lets only the person who asked see responders with their numbers', function () {
    $d = donor();
    $asker = person();
    $this->actingAs($asker)->post('/requests', requestData(['contact_phone' => $asker->phone]));
    $r = BloodRequest::first();
    $token = RequestNotification::where('user_id', $d->id)->value('token');
    $this->post("/r/{$r->code}/respond", ['status' => 'can_donate', 'token' => $token]);

    $this->actingAs($asker)->get("/r/{$r->code}")->assertInertia(fn (Assert $p) => $p->where('viewer', 'owner')->where('responders.0.phone', $d->phone));
    $this->actingAs(person())->get("/r/{$r->code}")->assertInertia(fn (Assert $p) => $p->where('responders', []));
    $this->actingAs(person())->post("/r/{$r->code}/close", ['status' => 'cancelled'])->assertForbidden();
});

it('records the donation, restarts the 120-day clock and fulfils the request', function () {
    $d = donor(['last_donated' => today()->subDays(200)]);
    $asker = person();
    $this->actingAs($asker)->post('/requests', requestData(['units' => 1, 'contact_phone' => $asker->phone]));
    $r = BloodRequest::first();
    $token = RequestNotification::where('user_id', $d->id)->value('token');
    auth()->logout();
    $this->post("/r/{$r->code}/respond", ['status' => 'can_donate', 'token' => $token]);

    $this->actingAs($asker)->post("/r/{$r->code}/donors/{$d->id}/donated")->assertRedirect();
    expect($r->fresh()->status)->toBe('fulfilled')
        ->and(Donation::where('user_id', $d->id)->where('request_id', $r->id)->exists())->toBeTrue()
        ->and($d->donorProfile->fresh()->last_donated->isToday())->toBeTrue()
        ->and($d->donorProfile->fresh()->isReady())->toBeFalse();
});

it('sends a one-to-one request only to the chosen donor', function () {
    $chosen = donor(['blood_group' => 'B+']);
    $other = donor(['blood_group' => 'B+']);
    $this->actingAs($p = person())->post('/requests', requestData(['patient_group' => 'B+', 'target_user_id' => $chosen->id, 'contact_phone' => $p->phone]))->assertRedirect();
    expect(sms()->to($chosen->phone, 'request'))->toHaveCount(1)
        ->and(sms()->to($other->phone))->toBeEmpty();

    $this->get('/requests')->assertInertia(fn (Assert $p) => $p->has('active', 0));
});

it('refuses a one-to-one request to an incompatible donor', function () {
    $a = donor(['blood_group' => 'A+']);
    $this->actingAs($p = person())->post('/requests', requestData(['patient_group' => 'O+', 'target_user_id' => $a->id, 'contact_phone' => $p->phone]))->assertSessionHasErrors('patient_group');
    expect(BloodRequest::count())->toBe(0);
});

it('texts more donors when nobody answers, then expires old requests', function () {
    Setting::put('sms_per_request', '2');
    $donors = collect(range(1, 5))->map(fn () => donor());
    $this->actingAs($p = person())->post('/requests', requestData(['contact_phone' => $p->phone]));
    $r = BloodRequest::first();
    expect(RequestNotification::count())->toBe(2);

    $this->artisan('requests:tick')->assertSuccessful();
    expect(RequestNotification::count())->toBe(2); // too soon

    $this->travel(50)->minutes();
    $this->artisan('requests:tick')->assertSuccessful();
    expect(RequestNotification::count())->toBe(4)
        ->and($r->fresh()->escalation_level)->toBe(1);

    $this->travel(3)->days();
    $this->artisan('requests:tick')->assertSuccessful();
    expect($r->fresh()->status)->toBe('expired')
        ->and(sms()->to($p->phone, 'closing'))->toHaveCount(1);
});

it('caps open requests per phone', function () {
    donor();
    $u = person();
    foreach (range(1, 3) as $i) {
        $this->actingAs($u)->post('/requests', requestData(['hospital' => "H$i", 'contact_phone' => $u->phone]))->assertSessionHasNoErrors();
    }
    $this->actingAs($u)->post('/requests', requestData(['hospital' => 'H4', 'contact_phone' => $u->phone]))->assertSessionHasErrors('contact_phone');
});

it('makes a signed-in person confirm a contact number that is not their own verified number', function () {
    $d = donor();
    $u = person();
    $this->actingAs($u)->post('/requests', requestData(['contact_phone' => '01711000009']))->assertRedirect(route('requests.create'));
    expect(BloodRequest::count())->toBe(0)->and(sms()->to($d->phone))->toBeEmpty();

    $this->actingAs($u)->post('/requests/confirm', ['code' => sms()->lastCode('01711000009')])->assertRedirect();
    $r = BloodRequest::firstOrFail();
    expect($r->contact_phone)->toBe('01711000009')
        ->and($r->requester_id)->toBe($u->id)
        ->and(sms()->to($d->phone, 'request'))->toHaveCount(1);
    $this->assertAuthenticatedAs($u);
});

it('makes a signed-in person with an unverified phone confirm it by code', function () {
    donor();
    $u = person(['phone_verified_at' => null]);
    $this->actingAs($u)->post('/requests', requestData(['contact_phone' => $u->phone]))->assertRedirect(route('requests.create'));
    expect(BloodRequest::count())->toBe(0);

    $this->actingAs($u)->post('/requests/confirm', ['code' => sms()->lastCode($u->phone)])->assertRedirect();
    expect(BloodRequest::count())->toBe(1)->and($u->fresh()->phone_verified_at)->not->toBeNull();
});

it('lists and counts only donors of the exact group asked for', function () {
    donor(['blood_group' => 'AB+']);
    donor(['blood_group' => 'AB-']);
    donor(['blood_group' => 'O-']);

    $this->get('/donors?group=AB%2B')->assertInertia(fn ($p) => $p->where('readyCount', 1)->has('donors.data', 1));
    $this->get('/')->assertInertia(fn ($p) => $p->where('canGive.AB+', 1)->where('canGive.O-', 1));
});
