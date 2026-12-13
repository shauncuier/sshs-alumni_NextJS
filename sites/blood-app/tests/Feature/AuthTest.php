<?php

use App\Mail\JoinLinkMail;
use App\Mail\LoginLinkMail;
use App\Models\User;
use App\Services\MemberAuth;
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
    Mail::assertSent(LoginLinkMail::class, 1);
    Mail::assertSent(JoinLinkMail::class, 1); // the unknown address is invited to join instead
    $this->get($link)->assertRedirect(route('me'));
    $this->assertAuthenticatedAs($u);

    auth()->logout();
    $this->get($link)->assertRedirect();
    $this->assertGuest();
});

it('keeps old manage links from failing loudly', function () {
    $this->get('/manage.php?t=d1.bad')->assertRedirect(route('login'));
});

function mainSiteAccount(bool $verified, ?string $phone = '01711000001'): object
{
    return (object) ['email' => 'alum@example.test', 'profile_id' => 'p-123', 'fullName' => 'Main Site Person', 'fullNameBn' => null, 'sscBatch' => 2009, 'phone' => $phone, 'verified' => $verified];
}

it('signs a verified alumnus in with the main-site password as a member', function () {
    $this->mock(MemberAuth::class)->shouldReceive('attempt')->with('alum@example.test', 'secret')->andReturn(mainSiteAccount(true));

    $this->post('/login/password', ['login' => 'Alum@Example.test', 'password' => 'secret'])->assertRedirect(route('me'));
    $u = User::where('email', 'alum@example.test')->first();
    expect($u->isMember())->toBeTrue()
        ->and($u->member_id)->toBe('p-123')
        ->and($u->phone)->toBe('01711000001')
        ->and($u->phone_verified_at)->not->toBeNull();
    $this->assertAuthenticatedAs($u);
});

it('signs a main-site account that is not a verified alumnus in as a guest', function () {
    $this->mock(MemberAuth::class)->shouldReceive('attempt')->andReturn(mainSiteAccount(false));

    $this->post('/login/password', ['login' => 'alum@example.test', 'password' => 'secret'])->assertRedirect(route('me'));
    $u = User::where('email', 'alum@example.test')->first();
    expect($u->isMember())->toBeFalse()->and($u->member_id)->toBeNull();
});

it('upgrades an existing guest to member and keeps their record', function () {
    $u = donor(user: ['source' => 'signup', 'phone' => '01711000001']);
    $this->mock(MemberAuth::class)->shouldReceive('attempt')->andReturn(mainSiteAccount(true));

    $this->post('/login/password', ['login' => 'alum@example.test', 'password' => 'secret'])->assertRedirect(route('me'));
    expect($u->fresh()->isMember())->toBeTrue()->and($u->fresh()->email)->toBe('alum@example.test');
    $this->assertAuthenticatedAs($u);
});

it('rejects a wrong main-site password and limits tries', function () {
    $this->mock(MemberAuth::class)->shouldReceive('attempt')->andReturn(null);
    foreach (range(1, 6) as $i) {
        $this->post('/login/password', ['login' => 'alum@example.test', 'password' => 'nope'])->assertSessionHasErrors('login');
    }
    $this->post('/login/password', ['login' => 'alum@example.test', 'password' => 'nope'])
        ->assertSessionHasErrors(['login' => 'অনেকবার চেষ্টা হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন বা ইমেইল লিংক নিন। / Too many tries. Wait 15 minutes or use an email link.']);
    $this->assertGuest();
});

it('signs in by mobile number, passing it on in 01 form', function () {
    $this->mock(MemberAuth::class)->shouldReceive('attempt')->with('01711000001', 'secret')->andReturn(mainSiteAccount(true));

    $this->post('/login/password', ['login' => '+880 1711-000001', 'password' => 'secret'])->assertRedirect(route('me'));
    expect(User::where('phone', '01711000001')->first()->email)->toBe('alum@example.test');
});

it('rejects a login that is neither an email nor a mobile number', function () {
    $this->post('/login/password', ['login' => 'hello', 'password' => 'x'])->assertSessionHasErrors('login');
});

it('finds no main-site account for an unknown email or number', function () {
    expect(app(MemberAuth::class)->attempt('nobody-'.uniqid().'@example.test', 'x'))->toBeNull()
        ->and(app(MemberAuth::class)->attempt('01300000009', 'x'))->toBeNull();
});

it('lets a new person join by email link as a guest, listed once an admin checks the number', function () {
    $this->post('/login/email', ['email' => 'new@example.test'])->assertSessionHasNoErrors();
    $link = null;
    Mail::assertSent(JoinLinkMail::class, function ($m) use (&$link) {
        $link = $m->url;

        return true;
    });
    $this->get($link)->assertRedirect(route('join'));
    $this->get('/join')->assertInertia(fn ($p) => $p->where('verifiedEmail', 'new@example.test')->where('verifiedPhone', null));

    $this->post('/join', ['name' => 'New Guest', 'blood_group' => 'B+', 'district' => 'feni'])->assertSessionHasErrors('phone');
    $this->post('/join', ['phone' => '01912000111', 'name' => 'New Guest', 'blood_group' => 'B+', 'district' => 'feni'])->assertRedirect(route('me'));
    $u = User::where('email', 'new@example.test')->first();
    expect($u->phone)->toBe('01912000111')
        ->and($u->isMember())->toBeFalse()
        ->and($u->phone_verified_at)->toBeNull()
        ->and($u->email_verified_at)->not->toBeNull()
        ->and($u->donorProfile->isListed())->toBeFalse();
    $this->assertAuthenticatedAs($u);
});

it('refuses a tampered join link', function () {
    $this->get('/join/email?e=abc')->assertForbidden();
});

it('keeps the password tab open after a failed try, even with a code sent earlier', function () {
    $this->mock(MemberAuth::class)->shouldReceive('attempt')->andReturn(null);
    $this->post('/login/code', ['phone' => '01912345678']);
    $this->get('/login')->assertInertia(fn ($p) => $p->where('mode', 'phone')->where('codeSentTo', '01912345678'));

    $this->from('/login')->post('/login/password', ['login' => 'alum@example.test', 'password' => 'nope'])->assertRedirect('/login');
    $this->get('/login')->assertInertia(fn ($p) => $p->where('mode', 'member'));

    $this->travel(11)->minutes();
    $this->get('/login')->assertInertia(fn ($p) => $p->where('mode', 'member')->where('codeSentTo', null));
});
