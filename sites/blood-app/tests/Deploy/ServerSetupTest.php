<?php

use Dotenv\Dotenv;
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
