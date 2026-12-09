<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Everyone who signs in: alumni members (copied from the standby by members:sync) and
        // people who signed up here. Sign-in is by phone code or an emailed link; no passwords.
        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('phone', 11)->unique();
            $table->string('email', 190)->nullable()->unique();
            $table->string('name', 100);
            $table->string('name_bn', 100)->nullable();
            $table->unsignedSmallInteger('batch')->nullable();
            $table->string('member_id', 36)->nullable()->unique();
            $table->string('source', 10)->default('signup');
            $table->string('role', 12)->default('user');
            $table->timestamp('phone_verified_at')->nullable();
            $table->timestamp('email_verified_at')->nullable();
            $table->rememberToken();
            $table->timestamps();
        });

        Schema::create('sessions', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->foreignId('user_id')->nullable()->index();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->longText('payload');
            $table->integer('last_activity')->index();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('users');
        Schema::dropIfExists('sessions');
    }
};
