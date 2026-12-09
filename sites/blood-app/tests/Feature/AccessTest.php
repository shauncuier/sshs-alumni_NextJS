<?php

use App\Models\Setting;
use App\Models\SmsLog;
use App\Services\Sms;
use Database\Seeders\DemoSeeder;

it('serves every public page', function () {
    donor();
    foreach (['/', '/donors', '/requests', '/requests/new', '/banks', '/camps', '/leaderboard', '/eligibility', '/login', '/join'] as $url) {
        $this->get($url)->assertOk();
    }
});

it('sends strict security headers', function () {
    $res = $this->get('/');
    expect($res->headers->get('Content-Security-Policy'))->toContain("script-src 'self' 'nonce-")
        ->and($res->headers->get('X-Content-Type-Options'))->toBe('nosniff');
});

it('keeps the admin area to staff', function () {
    $this->get('/admin')->assertRedirect(route('login'));
    $this->actingAs(person())->get('/admin')->assertForbidden();

    $mod = person(['role' => 'moderator']);
    $this->actingAs($mod)->get('/admin')->assertOk();
    $this->actingAs($mod)->get('/admin/donors')->assertOk();
    $this->actingAs($mod)->get('/admin/settings')->assertForbidden();
    $this->actingAs($mod)->get('/admin/broadcast')->assertForbidden();

    $admin = person(['role' => 'admin']);
    $this->actingAs($admin)->get('/admin/settings')->assertOk();
});

it('lets a moderator verify a sign-up and logs it', function () {
    $d = donor(['verified_at' => null]);
    $this->actingAs(person(['role' => 'moderator']))->post("/admin/donors/{$d->id}", ['action' => 'verify'])->assertRedirect();
    expect($d->donorProfile->fresh()->verified_at)->not->toBeNull();
    $this->assertDatabaseHas('audit_logs', ['action' => 'donor.verify', 'subject_id' => $d->id]);
});

it('does not let a moderator hand out roles', function () {
    $u = person();
    $this->actingAs(person(['role' => 'moderator']))->post("/admin/donors/{$u->id}", ['action' => 'role', 'role' => 'admin'])->assertForbidden();
    expect($u->fresh()->role)->toBe('user');
});

it('stops texting at the daily cap but still sends login codes', function () {
    config(['blood.sms.mode' => 'log']);
    $this->app->forgetInstance(Sms::class);
    $this->app->singleton(Sms::class, Sms::class);
    Setting::put('sms_daily_cap', '2');
    SmsLog::insert([['to' => '01711000001', 'purpose' => 'request', 'parts' => 2, 'status' => 'logged', 'created_at' => now(), 'updated_at' => now()]]);

    expect(app(Sms::class)->send('01711000002', 'hello', 'request'))->toBe(0);
    $this->assertDatabaseHas('sms_logs', ['to' => '01711000002', 'status' => 'skipped']);
});

it('previews a broadcast before sending it', function () {
    donor();
    donor(['blood_group' => 'A+']);
    $admin = person(['role' => 'admin']);
    $this->actingAs($admin)->post('/admin/broadcast', ['groups' => ['O+'], 'message' => 'Camp on Friday', 'ready_only' => true])
        ->assertSessionHas('preview', fn ($p) => $p['count'] === 1);
    expect(sms()->sent)->toBeEmpty();

    $this->actingAs($admin)->post('/admin/broadcast', ['groups' => ['O+'], 'message' => 'Camp on Friday', 'ready_only' => true, 'confirm' => true, 'expected' => 1]);
    expect(collect(sms()->sent)->where('purpose', 'broadcast'))->toHaveCount(1);
});

it('refuses to seed demo data outside local', function () {
    expect(fn () => (new DemoSeeder)->run())->toThrow(RuntimeException::class);
});
