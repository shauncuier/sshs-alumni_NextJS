<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

/**
 * The old plain-PHP app used this same database. Its tables are kept as legacy_* so
 * blood:import-legacy can copy them and old emailed manage links keep working.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Old blood_requests had a blood_group column; the new one has patient_group.
        if (Schema::hasTable('blood_requests') && Schema::hasColumn('blood_requests', 'blood_group')) {
            Schema::rename('blood_requests', 'legacy_blood_requests');
        }
        foreach (['donors', 'member_prefs', 'rate_limits'] as $table) {
            if (Schema::hasTable($table) && ! Schema::hasTable('legacy_'.$table)) {
                Schema::rename($table, 'legacy_'.$table);
            }
        }
    }

    /** Rollback: give the old app its tables back (the new blood_requests is dropped first). */
    public function down(): void
    {
        foreach (['blood_requests', 'donors', 'member_prefs', 'rate_limits'] as $table) {
            if (Schema::hasTable('legacy_'.$table) && ! Schema::hasTable($table)) {
                Schema::rename('legacy_'.$table, $table);
            }
        }
    }
};
