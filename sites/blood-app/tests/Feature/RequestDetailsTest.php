<?php

use App\Models\BloodRequest;
use App\Models\RequestReport;
use Illuminate\Support\Facades\Auth;
use Inertia\Testing\AssertableInertia as Assert;

it('keeps the patient name private and puts component and urgency in the donor SMS', function () {
    $d = donor(['blood_group' => 'O+']);
    $asker = person();
    $this->actingAs($asker)->post('/requests', requestData([
        'contact_phone' => $asker->phone,
        'patient_name' => 'Karim Uddin',
        'component' => 'platelets',
        'urgency' => 'critical',
        'relationship' => 'ভাই',
        'alt_phone' => '01811-222333',
    ]))->assertRedirect();
    $r = BloodRequest::firstOrFail();
    expect($r->alt_phone)->toBe('01811222333')
        ->and($r->reference())->toBe('EXB-'.$r->code);

    $text = sms()->to($d->phone, 'request')[0]['message'];
    expect($text)->toContain('URGENT O+ platelets needed at')
        ->and($text)->not->toContain('Karim')
        ->and(strlen($text))->toBeLessThanOrEqual(160);

    // Owner sees the name; the public and donors do not.
    $this->get("/r/{$r->code}")->assertInertia(fn (Assert $p) => $p->where('request.patient_name', 'Karim Uddin')
        ->where('request.ref', 'EXB-'.$r->code)->where('request.urgency', 'critical'));
    Auth::logout();
    $this->get("/r/{$r->code}")->assertInertia(fn (Assert $p) => $p->where('request.patient_name', null)
        ->where('request.alt_phone', null)->where('request.relationship', null))
        ->assertDontSee('Karim Uddin');
});

it('rejects an unknown component or urgency', function () {
    $asker = person();
    $this->actingAs($asker)->post('/requests', requestData(['contact_phone' => $asker->phone, 'component' => 'gold', 'urgency' => 'whenever']))
        ->assertSessionHasErrors(['component', 'urgency']);
    expect(BloodRequest::count())->toBe(0);
});

it('keeps the typed form while the SMS code step is open', function () {
    $this->post('/requests', requestData(['patient_name' => 'Karim']))->assertRedirect(route('requests.create'));
    $this->post('/requests/cancel-pending');
    $this->get('/requests/new')->assertInertia(fn (Assert $p) => $p->where('pending', null)->where('draft.patient_name', 'Karim'));
});

it('lets the requester track a request by reference and number', function () {
    $r = BloodRequest::create(requestData(['code' => 'AB12CD', 'contact_phone' => '01711000009']));

    // Wrong number and wrong reference give the same answer, and send nothing.
    $this->post('/track', ['ref' => 'EXB-AB12CD', 'phone' => '01711000008'])->assertSessionHasErrors('ref');
    $this->post('/track', ['ref' => 'EXB-ZZ99ZZ', 'phone' => '01711000009'])->assertSessionHasErrors('ref');
    expect(sms()->to('01711000009'))->toBeEmpty();

    $this->post('/track', ['ref' => 'exb ab12cd', 'phone' => '+880 1711-000009'])->assertRedirect(route('requests.track'));
    $this->get('/track')->assertInertia(fn (Assert $p) => $p->component('requests/track')->where('pending.ref', 'EXB-AB12CD'));
    $code = sms()->lastCode('01711000009');
    $this->post('/track/verify', ['code' => $code === '9999' ? '8888' : '9999'])->assertSessionHasErrors('code');
    $this->post('/track/verify', ['code' => $code])->assertRedirect(route('requests.show', 'AB12CD'));

    $this->get('/r/AB12CD')->assertInertia(fn (Assert $p) => $p->where('viewer', 'owner'));
    expect($r->fresh()->isOwnedBy(Auth::user()))->toBeTrue();
});

it('takes one report per visitor and shows it to admins', function () {
    $r = BloodRequest::create(requestData(['code' => 'RP12CD']));

    $this->post('/r/RP12CD/report', ['reason' => 'money', 'note' => 'Asked for 2000 taka'])->assertRedirect();
    $this->post('/r/RP12CD/report', ['reason' => 'fake'])->assertRedirect();
    $this->post('/r/RP12CD/report', ['reason' => 'nonsense'])->assertSessionHasErrors('reason');
    expect(RequestReport::where('request_id', $r->id)->count())->toBe(1)
        ->and(RequestReport::first()->reason)->toBe('money');
    $this->get('/r/RP12CD')->assertInertia(fn (Assert $p) => $p->where('reported', true));

    $admin = person(['role' => 'admin']);
    $this->actingAs($admin)->get('/admin/requests?status=reported')->assertInertia(fn (Assert $p) => $p
        ->where('reportedCount', 1)->has('requests.data', 1)->where('requests.data.0.reports.0.reason', 'money'));
    $this->actingAs($admin)->get('/admin/requests?q=exb-rp12cd')->assertInertia(fn (Assert $p) => $p->has('requests.data', 1));

    $this->actingAs($admin)->post('/admin/requests/RP12CD', ['action' => 'resolve_reports'])->assertRedirect();
    expect(RequestReport::first()->resolved_at)->not->toBeNull();
});

it('does not let the requester report their own request', function () {
    $asker = person();
    BloodRequest::create(requestData(['code' => 'OW12CD', 'contact_phone' => $asker->phone, 'requester_id' => $asker->id]));
    $this->actingAs($asker)->post('/r/OW12CD/report', ['reason' => 'fake'])->assertForbidden();
});
