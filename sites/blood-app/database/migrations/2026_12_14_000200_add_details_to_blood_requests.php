<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Request form v2: more about the patient and the need, plus reports from the public. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('blood_requests', function (Blueprint $table) {
            // Private: shown to the requester and admins only, never in texts or public pages.
            $table->string('patient_name', 100)->nullable()->after('requester_id');
            // whole | red_cells | platelets | plasma
            $table->string('component', 12)->default('whole')->after('patient_group');
            // critical | urgent | planned
            $table->string('urgency', 10)->default('urgent')->after('component');
            $table->string('relationship', 30)->nullable()->after('contact_phone');
            $table->string('alt_phone', 11)->nullable()->after('relationship');
        });

        Schema::create('request_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('request_id')->constrained('blood_requests')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            // fake | money | wrong | abuse | other
            $table->string('reason', 10);
            $table->string('note', 300)->nullable();
            $table->char('ip_hash', 64);
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();
            $table->unique(['request_id', 'ip_hash']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('request_reports');
        Schema::table('blood_requests', function (Blueprint $table) {
            $table->dropColumn(['patient_name', 'component', 'urgency', 'relationship', 'alt_phone']);
        });
    }
};
