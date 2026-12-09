<?php

use App\Models\BloodRequest;
use App\Models\DonorProfile;
use App\Models\Setting;
use App\Models\User;
use Dotenv\Dotenv;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** An old-app config file with awkward characters in every secret. */
function oldConfig(array $extra = []): string
{
    $file = tempnam(sys_get_temp_dir(), 'blood-cfg');
    $cfg = array_replace_recursive([
        'base_url' => 'https://blood.exsabujian.org/',
        'secret' => 's3cr#et $HOME',
        'db' => ['host' => '127.0.0.1', 'port' => 3306, 'name' => 'u1_blood', 'user' => 'u1_blood', 'pass' => "p@ss'w\"o\$rd\\x"],
        'STANDBY_DATABASE_URL' => 'mysql://reader:pw%40x@gateway01.example.tidbcloud.com:4000/sshs_standby?sslaccept=strict',
        'mail' => ['mode' => 'smtp', 'host' => 'smtp.hostinger.com', 'port' => 465, 'user' => 'info@exsabujian.org', 'pass' => 'm#ail pass', 'from' => 'info@exsabujian.org', 'from_name' => 'প্রাক্তন সবুজিয়ান পরিষদ', 'admin_to' => 'info@exsabujian.org'],
        'sms' => ['mode' => 'live', 'api_url' => 'https://bulksmsbd.net/api/smsapi', 'api_key' => 'k$ey1', 'sender_id' => '8809617'],
    ], $extra);
    file_put_contents($file, '<?php return '.var_export($cfg, true).';');

    return $file;
}

it('writes the server .env from the old config without printing secrets', function () {
    $from = oldConfig();
    $to = tempnam(sys_get_temp_dir(), 'blood-env');
    unlink($to);

    $this->artisan('blood:install', ['--from' => $from, '--to' => $to])
        ->expectsOutputToContain('.env written with:')
        ->doesntExpectOutputToContain('p@ss')
        ->doesntExpectOutputToContain('k$ey1')
        ->assertSuccessful();

    $env = Dotenv::parse(file_get_contents($to));
    expect($env['DB_PASSWORD'])->toBe("p@ss'w\"o\$rd\\x")
        ->and($env['BULKSMS_API_KEY'])->toBe('k$ey1')
        ->and($env['BLOOD_LEGACY_SECRET'])->toBe('s3cr#et $HOME')
        ->and($env['MAIL_PASSWORD'])->toBe('m#ail pass')
        ->and($env['MAIL_SCHEME'])->toBe('smtps')
        ->and($env['MAIL_FROM_NAME'])->toBe('প্রাক্তন সবুজিয়ান পরিষদ')
        ->and($env['STANDBY_DATABASE_URL'])->toContain('tidbcloud.com')
        ->and($env['APP_URL'])->toBe('https://blood.exsabujian.org')
        ->and($env['APP_ENV'])->toBe('production')
        ->and($env['APP_DEBUG'])->toBe('false')
        ->and($env['SMS_MODE'])->toBe('live')
        ->and($env['APP_KEY'])->toStartWith('base64:');

    // A second run leaves it alone; --force rewrites it but keeps the key.
    $key = $env['APP_KEY'];
    $this->artisan('blood:install', ['--from' => $from, '--to' => $to])->expectsOutputToContain('already exists')->assertSuccessful();
    $this->artisan('blood:install', ['--from' => $from, '--to' => $to, '--force' => true])->assertSuccessful();
    expect(Dotenv::parse(file_get_contents($to))['APP_KEY'])->toBe($key);

    unlink($from);
    unlink($to);
});

it('takes the member database from an array config too', function () {
    $from = oldConfig(['STANDBY_DATABASE_URL' => '', 'members_db' => ['host' => 'tidb.example', 'port' => 4000, 'name' => 'sshs_standby', 'user' => 'reader', 'pass' => 'x', 'tls' => true]]);
    $to = sys_get_temp_dir().'/blood-env-'.uniqid();

    $this->artisan('blood:install', ['--from' => $from, '--to' => $to])->assertSuccessful();
    $env = Dotenv::parse(file_get_contents($to));
    expect($env['MEMBERS_DB_HOST'])->toBe('tidb.example')
        ->and($env['MEMBERS_DB_PASSWORD'])->toBe('x')
        ->and($env['MEMBERS_DB_TLS'])->toBe('true');

    unlink($from);
    unlink($to);
});

it('fails clearly when the old config is missing', function () {
    $this->artisan('blood:install', ['--from' => '/nope/config.php', '--to' => sys_get_temp_dir().'/never'])
        ->expectsOutputToContain('Old config not found')
        ->assertFailed();
});

it('renames the old app tables to legacy_* and back on rollback', function () {
    $migration = require database_path('migrations/2026_12_09_000050_rename_legacy_tables.php');
    Schema::dropIfExists('legacy_rate_limits');
    Schema::dropIfExists('rate_limits');
    Schema::create('rate_limits', fn ($t) => $t->string('k'));

    try {
        $migration->up();
        expect(Schema::hasTable('legacy_rate_limits'))->toBeTrue()->and(Schema::hasTable('rate_limits'))->toBeFalse();

        $migration->down();
        expect(Schema::hasTable('rate_limits'))->toBeTrue()->and(Schema::hasTable('legacy_rate_limits'))->toBeFalse();
    } finally {
        Schema::dropIfExists('rate_limits');
        Schema::dropIfExists('legacy_rate_limits');
    }
});

it('never re-texts donors for requests imported from the old app', function () {
    $this->artisan('migrate');
    Schema::dropIfExists('legacy_blood_requests');
    Schema::create('legacy_blood_requests', function ($t) {
        $t->increments('id');
        $t->string('blood_group', 3);
        $t->unsignedTinyInteger('units');
        $t->string('hospital');
        $t->string('district');
        $t->date('needed_by');
        $t->string('contact_name');
        $t->string('contact_phone');
        $t->string('note')->default('');
        $t->string('target')->nullable();
        $t->unsignedSmallInteger('notified')->default(0);
        $t->unsignedSmallInteger('texted')->default(0);
        $t->string('status')->default('open');
        $t->char('ip_hash', 64);
        $t->dateTime('created_at');
    });
    DB::table('legacy_blood_requests')->insert([
        'blood_group' => 'O-', 'units' => 1, 'hospital' => 'Legacy Hospital', 'district' => 'chattogram',
        'needed_by' => now()->addDays(3)->toDateString(), 'contact_name' => 'Old Seeker', 'contact_phone' => '01766000001',
        'notified' => 12, 'texted' => 12, 'status' => 'open', 'ip_hash' => str_repeat('a', 64), 'created_at' => now()->subHours(4),
    ]);
    $donor = User::create(['phone' => '01766000002', 'name' => 'Ready O-', 'source' => 'signup', 'phone_verified_at' => now()]);
    DonorProfile::create(['user_id' => $donor->id, 'blood_group' => 'O-', 'district' => 'chattogram', 'available' => true, 'verified_at' => now()]);

    try {
        $this->artisan('blood:import-legacy', ['--force' => true])->assertSuccessful();
        $r = BloodRequest::where('hospital', 'Legacy Hospital')->firstOrFail();
        expect($r->status)->toBe('open');

        $this->artisan('requests:tick')->assertSuccessful();
        expect(sms()->to('01766000002', 'request'))->toBeEmpty()
            ->and($r->fresh()->escalation_level)->toBeGreaterThan((int) config('blood.requests.max_escalations'));
    } finally {
        BloodRequest::where('hospital', 'Legacy Hospital')->delete();
        DonorProfile::where('user_id', $donor->id)->delete();
        $donor->delete();
        User::where('phone', '01766000001')->delete();
        Setting::where('key', 'legacy_imported_at')->delete();
        Schema::dropIfExists('legacy_blood_requests');
    }
});
