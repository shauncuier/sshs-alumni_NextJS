<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('audit_logs', function (Blueprint $table) {
            $table->string('result', 10)->default('ok')->after('details');
            $table->string('device', 80)->nullable()->after('result');
            $table->char('ip_hash', 64)->nullable()->after('device');
            $table->index(['action', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::table('audit_logs', function (Blueprint $table) {
            $table->dropIndex(['action', 'created_at']);
            $table->dropColumn(['result', 'device', 'ip_hash']);
        });
    }
};
