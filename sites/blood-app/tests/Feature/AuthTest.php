<?php

use App\Mail\JoinLinkMail;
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

    $this->post('/join', ['name' => 'New Donor', 'blood_group' => 'A+', 'district' => 'feni'])->assertSessionHasErrors('consent');
    expect(User::where('phone', '01912345678')->exists())->toBeFalse();

    $this->post('/join', ['name' => 'New Donor', 'blood_group' => 'A+', 'district' => 'feni', 'consent' => '1'])->assertRedirect(route('me'));
    $u = User::where('phone', '01912345678')->first();
    expect($u->donorProfile->consented_at)->not->toBeNull()
        ->and($u->donorProfile->blood_group)->toBe('A+')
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

it('sends the link for a listed mobile number to that account\'s email', function () {
    $u = donor(user: ['email' => 'member@example.test', 'source' => 'member']);
    $this->post('/login/email', ['email' => '+880 '.substr($u->phone, 1)])->assertSessionHasNoErrors();

    $link = null;
    Mail::assertSent(LoginLinkMail::class, function ($m) use (&$link) {
        $link = $m->url;

        return $m->hasTo('member@example.test');
    });
    $this->get($link)->assertRedirect(route('me'));
    $this->assertAuthenticatedAs($u);
});

it('asks for an email or an SMS code when the number has no email', function () {
    $u = donor();
    $this->post('/login/email', ['email' => $u->phone])->assertSessionHasErrors('email');
    $this->post('/login/email', ['email' => '01300000009'])->assertSessionHasErrors('email');
    $this->post('/login/email', ['email' => 'hello'])->assertSessionHasErrors('email');
    Mail::assertNothingSent();
});

it('lets a new person join by email link as a guest, listed once an admin checks the number', function () {
    $this->post('/login/email', ['email' => 'new@example.test'])->assertSessionHasNoErrors();
    $link = null;
    Mail::assertSent(JoinLinkMail::class, function ($m) use (&$link) {
        $link = $m->url;

        return true;
    });
    // A short token only: nothing in the URL a mail app could re-encode.
    expect($link)->toMatch('#/join/email/[A-Za-z0-9]{48}$#');
    $this->get($link)->assertRedirect(route('join'));
    $this->get('/join')->assertInertia(fn ($p) => $p->where('verifiedEmail', 'new@example.test')->where('verifiedPhone', null));

    $this->post('/join', ['name' => 'New Guest', 'blood_group' => 'B+', 'district' => 'feni'])->assertSessionHasErrors('phone');
    $this->post('/join', ['phone' => '01912000111', 'name' => 'New Guest', 'blood_group' => 'B+', 'district' => 'feni', 'consent' => '1'])->assertRedirect(route('me'));
    $u = User::where('email', 'new@example.test')->first();
    expect($u->phone)->toBe('01912000111')
        ->and($u->isMember())->toBeFalse()
        ->and($u->phone_verified_at)->toBeNull()
        ->and($u->email_verified_at)->not->toBeNull()
        ->and($u->donorProfile->isListed())->toBeFalse();
    $this->assertAuthenticatedAs($u);

    // Used once: opening it again asks for a new link instead of an error page.
    auth()->logout();
    $this->get($link)->assertRedirect(route('login', ['mode' => 'email']));
});

it('sends unknown, expired and old-style join links to the sign-in page, not an error', function () {
    $this->get('/join/email/'.str_repeat('a', 48))->assertRedirect(route('login', ['mode' => 'email']));
    $this->get('/join/email?e=abc&expires=1&signature=x')->assertRedirect(route('login', ['mode' => 'email']));

    $this->post('/login/email', ['email' => 'late@example.test']);
    $link = null;
    Mail::assertSent(JoinLinkMail::class, function ($m) use (&$link) {
        $link = $m->url;

        return true;
    });
    $this->travel(31)->minutes();
    $this->get($link)->assertRedirect(route('login', ['mode' => 'email']));
    $this->assertGuest();
});

it('opens the email tab by default and the code tab only while a code is fresh', function () {
    $this->get('/login')->assertInertia(fn ($p) => $p->where('mode', 'email'));
    $this->post('/login/code', ['phone' => '01912345678']);
    $this->get('/login')->assertInertia(fn ($p) => $p->where('mode', 'phone')->where('codeSentTo', '01912345678'));

    $this->travel(11)->minutes();
    $this->get('/login')->assertInertia(fn ($p) => $p->where('mode', 'email')->where('codeSentTo', null));
});

it('writes each sign-in step to the auth log, masked', function () {
    $file = storage_path('logs/auth-test-'.uniqid().'.log');
    config(['logging.channels.auth' => ['driver' => 'single', 'path' => $file, 'level' => 'info']]);
    donor(user: ['email' => 'logged@example.test']);
    $this->post('/login/email', ['email' => 'logged@example.test']);
    $this->get('/join/email/'.str_repeat('b', 48));

    $log = file_get_contents($file);
    @unlink($file);
    expect($log)->toContain('link.sent')->toContain('lo***@example.test')->toContain('join_link.expired')
        ->not->toContain('logged@example.test');
});

it('has no password sign-in: the main site\'s standby copy holds no passwords', function () {
    $this->post('/login/password', ['login' => 'a@example.test', 'password' => 'x'])->assertNotFound();
});

it('keeps people signed in after the session ends, with a long-lived remember cookie', function () {
    $u = donor();
    $this->post('/login/code', ['phone' => $u->phone]);
    $res = $this->post('/login/verify', ['phone' => $u->phone, 'code' => sms()->lastCode($u->phone)]);

    $remember = collect($res->headers->getCookies())->first(fn ($c) => str_starts_with($c->getName(), 'remember_web_'));
    expect($remember)->not->toBeNull()
        ->and($remember->getExpiresTime())->toBeGreaterThan(now()->addDays(300)->getTimestamp());

    // Browser reopened later: the session is gone, only the remember cookie is left.
    $this->flushSession();
    app('auth')->forgetGuards();

    $this->withUnencryptedCookie($remember->getName(), $remember->getValue())
        ->get('/me')->assertOk();
    $this->assertAuthenticatedAs($u);

    // Signing out replaces the remember token, so the old cookie stops working.
    $this->post('/logout');
    $this->flushSession();
    app('auth')->forgetGuards();
    $this->withUnencryptedCookie($remember->getName(), $remember->getValue())
        ->get('/me')->assertRedirect();
    $this->assertGuest();
});
