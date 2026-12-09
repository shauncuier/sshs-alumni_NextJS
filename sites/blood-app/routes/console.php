<?php

use Illuminate\Support\Facades\Schedule;

/*
 * Hostinger cron runs `php artisan schedule:run` every minute.
 * The queue worker stops when the queue is empty, so no process stays running on shared hosting.
 */
Schedule::command('queue:work --stop-when-empty --max-time=50')->everyMinute()->withoutOverlapping();
Schedule::command('requests:tick')->everyFiveMinutes()->withoutOverlapping();
Schedule::command('members:sync')->everyTenMinutes()->withoutOverlapping();
Schedule::command('camps:remind')->hourly()->withoutOverlapping();
