<?php
// Copy to one of these paths and fill in. Never commit the real file.
//   Server: /home/<user>/domains/exsabujian.org/blood-private/config.php  (outside public_html)
//   Local:  sites/blood/private/config.php                                (git-ignored)
// Generate the admin hash with:  php -r "echo password_hash('your-password', PASSWORD_DEFAULT), PHP_EOL;"
return [
    'base_url' => 'https://blood.exsabujian.org',
    // Long random string; signs donor links and hashes IPs. Changing it breaks every emailed link.
    'secret' => 'change-me-to-64-random-hex-chars',
    'db' => [
        'host' => '127.0.0.1',
        'port' => 3306,
        'name' => 'u000000000_blood',
        'user' => 'u000000000_blood',
        'pass' => '',
    ],
    'mail' => [
        'mode' => 'smtp', // 'smtp' or 'log' (local dev: writes private/mail.log)
        'host' => 'smtp.hostinger.com',
        'port' => 465,
        'user' => 'info@exsabujian.org',
        'pass' => '',
        'from' => 'info@exsabujian.org',
        'from_name' => 'প্রাক্তন সবুজিয়ান পরিষদ',
        // Gets a copy of every blood request.
        'admin_to' => 'info@exsabujian.org',
    ],
    // BulkSMSBD, the same account as the main site (SMS_API_KEY / SMS_SENDER_ID there).
    'sms' => [
        'mode' => 'live', // 'live', 'log' (local dev: writes private/sms.log) or 'off'
        'api_url' => 'https://bulksmsbd.net/api/smsapi',
        'api_key' => '',
        'sender_id' => '',
        'per_request' => 20, // most donors texted for one request
        'daily_cap' => 200,  // most texts a day, across all requests
    ],
    'admin_password_hash' => '',
];
