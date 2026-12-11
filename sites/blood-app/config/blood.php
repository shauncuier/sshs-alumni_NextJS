<?php

return [
    // Days between whole-blood donations.
    'gap_days' => 120,

    // District the forms start on: the school is in Sitakunda, Chattogram.
    'default_district' => 'chattogram',

    // Old plain-PHP app's link secret, so emailed manage links (manage.php?t=...) keep working.
    'legacy_secret' => env('BLOOD_LEGACY_SECRET'),

    'admin_email' => env('BLOOD_ADMIN_EMAIL', 'info@exsabujian.org'),

    'sms' => [
        // live: send through BulkSMSBD; log: write to storage/logs/sms.log; off: send nothing.
        'mode' => env('SMS_MODE', 'log'),
        'api_url' => env('BULKSMS_API_URL', 'https://bulksmsbd.net/api/smsapi'),
        'api_key' => env('BULKSMS_API_KEY'),
        'sender_id' => env('BULKSMS_SENDER_ID'),
        // Defaults; admins can change them in Settings.
        'per_request' => 20,
        'daily_cap' => 300,
        'cost_per_part' => 0.35,
    ],

    'otp' => [
        // Brand and length are fixed by the gateway's approved OTP template: "Your ExSabujian OTP is XXXX".
        'brand' => env('OTP_BRAND_NAME', 'ExSabujian'),
        'length' => 4,
        'ttl_minutes' => 10,
        'max_attempts' => 5,
    ],

    'requests' => [
        'max_open_per_phone' => 3,
        'escalate_after_minutes' => 45,
        'max_escalations' => 2,
    ],

    'members' => [
        'sync_minutes' => 10,
    ],
];
