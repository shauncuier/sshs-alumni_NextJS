<?php

namespace Tests;

use App\Services\Sms;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Mail;
use RuntimeException;
use Tests\Support\FakeSms;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        // Tests only ever run against the local test database.
        if (config('database.connections.mysql.database') !== 'sshs_blood_test' || config('database.connections.mysql.host') !== '127.0.0.1') {
            throw new RuntimeException('Tests must use the local sshs_blood_test database.');
        }
        $this->app->singleton(Sms::class, FakeSms::class);
        Mail::fake();
    }
}
