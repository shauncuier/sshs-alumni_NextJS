<?php

use App\Models\User;

it('makes a phone number an admin and logs it', function () {
    $u = person();

    $this->artisan('blood:admin', ['phone' => '+88'.$u->phone])->assertSuccessful();
    expect($u->fresh()->role)->toBe('admin');
    $this->assertDatabaseHas('audit_logs', ['action' => 'user.role', 'subject_id' => $u->id]);

    $this->artisan('blood:admin', ['phone' => $u->phone, '--role' => 'moderator'])->assertSuccessful();
    expect($u->fresh()->role)->toBe('moderator');
});

it('creates an account for a new admin only with a name', function () {
    $this->artisan('blood:admin', ['phone' => '01712345678'])->expectsOutputToContain('members:sync')->assertFailed();
    expect(User::where('phone', '01712345678')->exists())->toBeFalse();

    $this->artisan('blood:admin', ['phone' => '01712345678', '--name' => 'Test Admin'])->assertSuccessful();
    expect(User::where('phone', '01712345678')->value('role'))->toBe('admin');
});

it('rejects bad phones and roles', function () {
    $this->artisan('blood:admin', ['phone' => '12345'])->assertFailed();
    $this->artisan('blood:admin', ['phone' => person()->phone, '--role' => 'king'])->assertFailed();
});

it('backs up every table with its rows', function () {
    $u = person();
    $dir = sys_get_temp_dir().'/blood-backup-'.uniqid();

    $this->artisan('blood:backup', ['--to' => $dir])->expectsOutputToContain('tables')->assertSuccessful();

    $files = glob($dir.'/blood-*.sql');
    expect($files)->toHaveCount(1);
    $sql = file_get_contents($files[0]);
    expect($sql)->toContain('CREATE TABLE `users`')
        ->and($sql)->toContain('CREATE TABLE `blood_requests`')
        ->and($sql)->toContain("'{$u->phone}'");

    array_map('unlink', $files);
    rmdir($dir);
});

it('keeps only the newest backups', function () {
    $dir = sys_get_temp_dir().'/blood-backup-'.uniqid();
    mkdir($dir);
    foreach (['20260101-010000', '20260102-010000', '20260103-010000'] as $stamp) {
        file_put_contents("{$dir}/blood-{$stamp}.sql", '-- old');
    }

    $this->artisan('blood:backup', ['--to' => $dir, '--keep' => 2])->assertSuccessful();

    $files = array_map('basename', glob($dir.'/blood-*.sql'));
    expect($files)->toHaveCount(2)
        ->and($files)->toContain('blood-20260103-010000.sql')
        ->and($files)->not->toContain('blood-20260101-010000.sql');

    array_map('unlink', glob($dir.'/blood-*.sql'));
    rmdir($dir);
});
