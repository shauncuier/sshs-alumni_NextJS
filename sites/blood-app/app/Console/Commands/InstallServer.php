<?php

namespace App\Console\Commands;

use Dotenv\Dotenv;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

/**
 * Writes the server .env from the old plain-PHP app's private config (blood-private/config.php),
 * so database, member database, mail and SMS secrets never pass through a person or a chat.
 * Prints only setting names, never values.
 */
#[Signature('blood:install
    {--from= : Old config file (default: ../blood-private/config.php next to the app)}
    {--to= : File to write (default: the app .env)}
    {--force : Replace an existing .env (its APP_KEY is kept)}')]
#[Description('Create the server .env from the old blood app config')]
class InstallServer extends Command
{
    public function handle(): int
    {
        $from = $this->option('from') ?: dirname(base_path()).'/blood-private/config.php';
        if (! is_readable($from)) {
            $this->error("Old config not found: {$from}");

            return self::FAILURE;
        }
        $cfg = require $from;
        if (! is_array($cfg)) {
            $this->error('Old config did not return an array.');

            return self::FAILURE;
        }

        $target = $this->option('to') ?: base_path('.env');
        $existing = is_file($target) ? self::parse((string) file_get_contents($target)) : [];
        if ($existing && ! $this->option('force')) {
            $this->warn('.env already exists. Use --force to rewrite it (APP_KEY is kept).');

            return self::SUCCESS;
        }

        $env = self::build($cfg, $existing['APP_KEY'] ?? null);
        file_put_contents($target, self::render($env));
        @chmod($target, 0600);

        $this->info('.env written with: '.implode(', ', array_keys(array_filter($env, fn ($v) => $v !== ''))));
        $missing = array_keys(array_filter(
            array_intersect_key($env, array_flip(['DB_PASSWORD', 'MAIL_PASSWORD', 'BULKSMS_API_KEY', 'BLOOD_LEGACY_SECRET'])),
            fn ($v) => $v === '',
        ));
        if ($missing) {
            $this->warn('Empty: '.implode(', ', $missing));
        }
        if (($env['STANDBY_DATABASE_URL'] ?? '') === '' && ($env['MEMBERS_DB_PASSWORD'] ?? '') === '') {
            $this->warn('No member database: members:sync will fail until it is set.');
        }

        return self::SUCCESS;
    }

    /**
     * @param  array<string, mixed>  $cfg
     * @return array<string, string>
     */
    public static function build(array $cfg, ?string $appKey = null): array
    {
        $db = (array) ($cfg['db'] ?? []);
        $mail = (array) ($cfg['mail'] ?? []);
        $sms = (array) ($cfg['sms'] ?? []);
        $members = (array) ($cfg['members_db'] ?? []);
        $port = (int) ($mail['port'] ?? 465);
        $smsMode = (string) ($sms['mode'] ?? 'live');

        $env = [
            'APP_NAME' => 'ExSabujian Blood',
            'APP_ENV' => 'production',
            'APP_KEY' => $appKey ?: 'base64:'.base64_encode(random_bytes(32)),
            'APP_DEBUG' => 'false',
            'APP_URL' => rtrim((string) ($cfg['base_url'] ?? 'https://blood.exsabujian.org'), '/'),
            'APP_TIMEZONE' => 'Asia/Dhaka',
            'LOG_CHANNEL' => 'daily',
            'LOG_LEVEL' => 'warning',

            'DB_CONNECTION' => 'mysql',
            'DB_HOST' => (string) ($db['host'] ?? '127.0.0.1'),
            'DB_PORT' => (string) ($db['port'] ?? 3306),
            'DB_DATABASE' => (string) ($db['name'] ?? ''),
            'DB_USERNAME' => (string) ($db['user'] ?? ''),
            'DB_PASSWORD' => (string) ($db['pass'] ?? ''),

            'STANDBY_DATABASE_URL' => trim((string) ($cfg['STANDBY_DATABASE_URL'] ?? '')),

            'SESSION_DRIVER' => 'database',
            'SESSION_SECURE_COOKIE' => 'true',
            'QUEUE_CONNECTION' => 'database',
            'CACHE_STORE' => 'database',

            'MAIL_MAILER' => ($mail['mode'] ?? 'smtp') === 'smtp' ? 'smtp' : 'log',
            'MAIL_SCHEME' => $port === 465 ? 'smtps' : 'smtp',
            'MAIL_HOST' => (string) ($mail['host'] ?? 'smtp.hostinger.com'),
            'MAIL_PORT' => (string) $port,
            'MAIL_USERNAME' => (string) ($mail['user'] ?? ''),
            'MAIL_PASSWORD' => (string) ($mail['pass'] ?? ''),
            'MAIL_FROM_ADDRESS' => (string) ($mail['from'] ?? $mail['user'] ?? 'info@exsabujian.org'),
            'MAIL_FROM_NAME' => (string) ($mail['from_name'] ?? 'ExSabujian Blood'),
            'BLOOD_ADMIN_EMAIL' => (string) ($mail['admin_to'] ?? 'info@exsabujian.org'),

            'SMS_MODE' => in_array($smsMode, ['live', 'log', 'off'], true) ? $smsMode : 'off',
            'BULKSMS_API_URL' => (string) ($sms['api_url'] ?? 'https://bulksmsbd.net/api/smsapi'),
            'BULKSMS_API_KEY' => (string) ($sms['api_key'] ?? ''),
            'BULKSMS_SENDER_ID' => (string) ($sms['sender_id'] ?? ''),

            'BLOOD_LEGACY_SECRET' => (string) ($cfg['secret'] ?? ''),
        ];

        // The old config may hold the member database as an array instead of a URL.
        if ($env['STANDBY_DATABASE_URL'] === '' && ($members['pass'] ?? '') !== '') {
            $env += [
                'MEMBERS_DB_HOST' => (string) ($members['host'] ?? ''),
                'MEMBERS_DB_PORT' => (string) ($members['port'] ?? 4000),
                'MEMBERS_DB_DATABASE' => (string) ($members['name'] ?? 'sshs_standby'),
                'MEMBERS_DB_USERNAME' => (string) ($members['user'] ?? ''),
                'MEMBERS_DB_PASSWORD' => (string) $members['pass'],
                'MEMBERS_DB_TLS' => ($members['tls'] ?? true) ? 'true' : 'false',
            ];
        }

        return $env;
    }

    /** @param  array<string, string>  $env */
    public static function render(array $env): string
    {
        $lines = ['# Written by php artisan blood:install. Secrets: never commit or share this file.'];
        foreach ($env as $key => $value) {
            $lines[] = $key.'='.self::quote($value);
        }

        return implode("\n", $lines)."\n";
    }

    /** Single quotes are literal in .env; values holding one use double quotes with escapes. */
    public static function quote(string $value): string
    {
        if ($value === '') {
            return '';
        }
        if (! str_contains($value, "'")) {
            return "'".$value."'";
        }

        return '"'.str_replace(['\\', '"', '$'], ['\\\\', '\\"', '\\$'], $value).'"';
    }

    /** @return array<string, string|null> */
    private static function parse(string $contents): array
    {
        return Dotenv::parse($contents);
    }
}
