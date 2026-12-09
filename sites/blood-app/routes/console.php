<?php

use Illuminate\Support\Facades\Schedule;

/*
 * Locally: php artisan schedule:work. On Hostinger each command below is its own cron job
 * (requests:tick every 5 min, members:sync every 10, camps:remind hourly), because shared
 * hosting blocks proc_open, which schedule:run needs. Nothing is queued today.
 */
Schedule::command('queue:work --stop-when-empty --max-time=50')->everyMinute()->withoutOverlapping();
Schedule::command('requests:tick')->everyFiveMinutes()->withoutOverlapping();
Schedule::command('members:sync')->everyTenMinutes()->withoutOverlapping();
Schedule::command('camps:remind')->hourly()->withoutOverlapping();
