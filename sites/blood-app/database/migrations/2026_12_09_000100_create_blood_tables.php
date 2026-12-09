<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('donor_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('blood_group', 3);
            $table->string('district', 30)->nullable();
            $table->string('area', 120)->nullable();
            $table->boolean('available')->default(true);
            $table->boolean('opted_out')->default(false);
            // Listed on the public top-donors board.
            $table->boolean('show_on_board')->default(false);
            $table->date('last_donated')->nullable();
            $table->timestamp('verified_at')->nullable();
            // Members: still verified on the main site. Sync turns this off instead of deleting.
            $table->boolean('member_active')->default(true);
            $table->timestamp('synced_at')->nullable();
            $table->timestamps();
            $table->index(['blood_group', 'district', 'available']);
        });

        Schema::create('blood_banks', function (Blueprint $table) {
            $table->id();
            $table->string('name', 150);
            $table->string('name_bn', 150)->nullable();
            // blood_bank | hospital | organization
            $table->string('type', 20)->default('blood_bank');
            $table->string('district', 30);
            $table->string('address', 255)->nullable();
            $table->json('phones')->nullable();
            $table->string('hours', 100)->nullable();
            $table->boolean('is_24h')->default(false);
            $table->string('map_url', 500)->nullable();
            $table->boolean('verified')->default(false);
            $table->boolean('active')->default(true);
            $table->timestamps();
            $table->index(['district', 'active']);
        });

        Schema::create('blood_requests', function (Blueprint $table) {
            $table->id();
            $table->string('code', 8)->unique();
            $table->foreignId('requester_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('patient_group', 3);
            $table->unsignedTinyInteger('units')->default(1);
            $table->unsignedTinyInteger('units_received')->default(0);
            $table->string('hospital', 150);
            $table->foreignId('bank_id')->nullable()->constrained('blood_banks')->nullOnDelete();
            $table->string('district', 30);
            $table->date('needed_by');
            $table->string('contact_name', 100);
            $table->string('contact_phone', 11);
            $table->string('note', 500)->nullable();
            // One chosen donor; null = every ready match.
            $table->foreignId('target_user_id')->nullable()->constrained('users')->nullOnDelete();
            // open | matched | fulfilled | closed | expired | cancelled
            $table->string('status', 10)->default('open');
            $table->unsignedTinyInteger('escalation_level')->default(0);
            $table->timestamp('last_escalated_at')->nullable();
            $table->unsignedSmallInteger('notified_count')->default(0);
            $table->unsignedSmallInteger('texted_count')->default(0);
            $table->char('ip_hash', 64)->nullable();
            $table->timestamp('closed_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'needed_by']);
        });

        Schema::create('request_notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('request_id')->constrained('blood_requests')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // Short secret in the SMS link: /r/{code}/{token}
            $table->string('token', 12)->unique();
            $table->boolean('by_sms')->default(false);
            $table->boolean('by_email')->default(false);
            $table->unsignedTinyInteger('round')->default(0);
            $table->timestamp('opened_at')->nullable();
            $table->timestamps();
            $table->unique(['request_id', 'user_id']);
        });

        Schema::create('request_responses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('request_id')->constrained('blood_requests')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // can_donate | cannot | donated | withdrawn
            $table->string('status', 12);
            $table->string('note', 300)->nullable();
            $table->timestamps();
            $table->unique(['request_id', 'user_id']);
        });

        Schema::create('camps', function (Blueprint $table) {
            $table->id();
            $table->string('title', 150);
            $table->string('title_bn', 150)->nullable();
            $table->text('description')->nullable();
            $table->string('venue', 200);
            $table->string('district', 30);
            $table->dateTime('starts_at');
            $table->dateTime('ends_at')->nullable();
            $table->unsignedSmallInteger('capacity')->nullable();
            $table->string('organizer', 150)->nullable();
            $table->string('contact_phone', 11)->nullable();
            $table->boolean('published')->default(true);
            $table->timestamp('reminded_at')->nullable();
            $table->timestamps();
            $table->index(['published', 'starts_at']);
        });

        Schema::create('camp_registrations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('camp_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // registered | attended | cancelled
            $table->string('status', 12)->default('registered');
            $table->timestamps();
            $table->unique(['camp_id', 'user_id']);
        });

        Schema::create('donations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('donated_on');
            // reported | request | camp | admin | legacy
            $table->string('source', 10)->default('reported');
            $table->foreignId('request_id')->nullable()->constrained('blood_requests')->nullOnDelete();
            $table->foreignId('camp_id')->nullable()->constrained()->nullOnDelete();
            $table->string('place', 150)->nullable();
            $table->foreignId('confirmed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['user_id', 'donated_on']);
        });

        Schema::create('otp_codes', function (Blueprint $table) {
            $table->id();
            $table->string('phone', 11);
            $table->string('code_hash', 64);
            $table->string('purpose', 12)->default('login');
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->timestamp('expires_at');
            $table->timestamp('used_at')->nullable();
            $table->char('ip_hash', 64)->nullable();
            $table->timestamps();
            $table->index(['phone', 'created_at']);
        });

        Schema::create('login_links', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->char('token_hash', 64)->unique();
            $table->string('redirect', 200)->nullable();
            $table->timestamp('expires_at');
            $table->timestamp('used_at')->nullable();
            $table->timestamps();
        });

        Schema::create('sms_logs', function (Blueprint $table) {
            $table->id();
            $table->string('to', 11);
            // otp | request | matched | reminder | broadcast | closing | camp | test
            $table->string('purpose', 12);
            $table->unsignedTinyInteger('parts')->default(1);
            // sent | logged | failed | skipped
            $table->string('status', 10);
            $table->string('response', 300)->nullable();
            $table->timestamps();
            $table->index('created_at');
        });

        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('action', 60);
            $table->string('subject_type', 40)->nullable();
            $table->unsignedBigInteger('subject_id')->nullable();
            $table->json('details')->nullable();
            $table->timestamps();
            $table->index('created_at');
        });

        Schema::create('settings', function (Blueprint $table) {
            $table->string('key', 60)->primary();
            $table->text('value')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['settings', 'audit_logs', 'sms_logs', 'login_links', 'otp_codes', 'donations', 'camp_registrations', 'camps', 'request_responses', 'request_notifications', 'blood_requests', 'blood_banks', 'donor_profiles'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
