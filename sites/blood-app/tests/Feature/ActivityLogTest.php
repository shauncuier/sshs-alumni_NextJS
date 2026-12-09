<?php

use App\Models\AuditLog;
use App\Models\User;

function lastLog(): AuditLog
{
    return AuditLog::latest('id')->firstOrFail();
}

it('logs a sign-in with phone, device and result, never the code', function () {
    $u = donor();
    $this->withHeader('User-Agent', 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36')
        ->post('/login/code', ['phone' => $u->phone]);
    $sent = lastLog();
    expect($sent->action)->toBe('login.code')
        ->and($sent->result)->toBe('ok')
        ->and($sent->details['phone'])->toBe($u->phone)
        ->and($sent->device)->toBe('Android · Chrome')
        ->and($sent->ip_hash)->toHaveLength(64);

    $code = sms()->lastCode($u->phone);
    $this->post('/login/verify', ['phone' => $u->phone, 'code' => $code]);
    $in = lastLog();
    expect($in->action)->toBe('login.verify')
        ->and($in->user_id)->toBe($u->id)
        ->and($in->result)->toBe('ok')
        ->and($in->details)->not->toHaveKey('code')
        ->and(json_encode($in->details))->not->toContain($code);
});

it('logs a wrong code as a failure with the reason', function () {
    $u = donor();
    $this->post('/login/code', ['phone' => $u->phone]);
    $code = sms()->lastCode($u->phone);
    $this->post('/login/verify', ['phone' => $u->phone, 'code' => $code === '000000' ? '111111' : '000000']);

    $log = lastLog();
    expect($log->action)->toBe('login.verify')
        ->and($log->result)->toBe('error')
        ->and($log->user_id)->toBeNull()
        ->and($log->details['phone'])->toBe($u->phone)
        ->and($log->details['error'])->toContain('Wrong or expired code');
});

it('logs sign-out against the person who signed out', function () {
    $u = donor();
    $this->actingAs($u)->post('/logout');
    expect(lastLog())->action->toBe('logout')->user_id->toBe($u->id);
});

it('logs profile actions', function () {
    $u = donor();
    $this->actingAs($u)->post('/me/status', ['available' => false]);
    expect(lastLog())->action->toBe('me.status')->user_id->toBe($u->id)
        ->and(lastLog()->details)->toHaveKey('available');
});

it('writes one entry, not two, when an admin action logs itself', function () {
    $admin = person(['role' => 'admin']);
    $d = donor(['verified_at' => null]);
    $before = AuditLog::count();
    $this->actingAs($admin)->post("/admin/donors/{$d->id}", ['action' => 'verify']);
    expect(AuditLog::count())->toBe($before + 1)
        ->and(lastLog()->action)->toBe('donor.verify')
        ->and(lastLog()->device)->not->toBeNull();
});

it('does not log plain page views', function () {
    $before = AuditLog::count();
    $this->get('/')->assertOk();
    $this->get('/donors')->assertOk();
    expect(AuditLog::count())->toBe($before);
});

it('shows the log to admins with filters', function () {
    $admin = person(['role' => 'admin']);
    $u = donor();
    $this->actingAs($u)->post('/logout');
    $this->actingAs($admin)->get('/admin/audit?kind=login&q='.$u->phone)
        ->assertOk()
        ->assertInertia(fn ($p) => $p->component('admin/audit')
            ->where('entries.total', 1)
            ->where('entries.data.0.action', 'logout')
            ->where('entries.data.0.phone', $u->phone));
    $this->actingAs(person(['role' => 'moderator']))->get('/admin/audit')->assertForbidden();
});

it('logs a used or bad sign-in link as a failure', function () {
    $this->get('/login/link/not-a-real-token')->assertRedirect();
    expect(lastLog())->action->toBe('login.link')->result->toBe('error')
        ->and(lastLog()->details['error'])->toContain('expired');
});
