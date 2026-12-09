<?php

use App\Mail\LoginLinkMail;
use App\Models\User;
use Illuminate\Support\Facades\Mail;

it('signs a known phone in with an SMS code', function () {
    $u = donor();
    $this->post('/login/code', ['phone' => '+880 '.substr($u->phone, 1)])->assertRedirect();
    $code = sms()->lastCode($u->phone);
    expect($code)->not->toBeNull();

    $this->post('/login/verify', ['phone' => $u->phone, 'code' => $code])->assertRedirect(route('me'));
    $this->assertAuthenticatedAs($u);
});

it('sends an unknown phone on to the donor form', function () {
    $this->post('/login/code', ['phone' => '01912345678']);
    $code = sms()->lastCode('01912345678');
    $this->post('/login/verify', ['phone' => '01912345678', 'code' => $code])->assertRedirect(route('join'));
    $this->assertGuest();

    $this->post('/join', ['name' => 'New Donor', 'blood_group' => 'A+', 'district' => 'feni'])->assertRedirect(route('me'));
    $u = User::where('phone', '01912345678')->first();
    expect($u->donorProfile->blood_group)->toBe('A+')
        ->and($u->donorProfile->isListed())->toBeTrue(); // phone checked by SMS: listed at once
    $this->assertAuthenticatedAs($u);
});

it('rejects a wrong code and kills the code after five tries', function () {
    $u = donor();
    $this->post('/login/code', ['phone' => $u->phone]);
    $code = sms()->lastCode($u->phone);
    $wrong = $code === '000000' ? '111111' : '000000';
    foreach (range(1, 5) as $i) {
        $this->post('/login/verify', ['phone' => $u->phone, 'code' => $wrong])->assertSessionHasErrors('code');
    }
    $this->post('/login/verify', ['phone' => $u->phone, 'code' => $code])->assertSessionHasErrors('code');
    $this->assertGuest();
});

it('limits code requests to one a minute per phone', function () {
    $this->post('/login/code', ['phone' => '01912345678'])->assertSessionHasNoErrors();
    $this->post('/login/code', ['phone' => '01912345678'])->assertSessionHasErrors('phone');
    expect(sms()->to('01912345678', 'otp'))->toHaveCount(1);
});

it('signs in with a one-time email link and says the same for unknown emails', function () {
    $u = donor(user: ['email' => 'donor@example.test']);
    $this->post('/login/email', ['email' => 'nobody@example.test'])->assertSessionHasNoErrors();
    $this->post('/login/email', ['email' => 'donor@example.test'])->assertSessionHasNoErrors();

    $link = null;
    Mail::assertSent(LoginLinkMail::class, function ($m) use (&$link) {
        $link = $m->url;

        return true;
    });
    Mail::assertSentCount(1);
    $this->get($link)->assertRedirect(route('me'));
    $this->assertAuthenticatedAs($u);

    auth()->logout();
    $this->get($link)->assertRedirect();
    $this->assertGuest();
});

it('keeps old manage links from failing loudly', function () {
    $this->get('/manage.php?t=d1.bad')->assertRedirect(route('login'));
});
