<?php

namespace App\Console\Commands;

use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Writes every table of the app database (structure + rows) to one .sql file, through PDO,
 * because shared hosting blocks exec() and so mysqldump. Restore with: mysql db < file.sql.
 */
#[Signature('blood:backup {--to= : Folder for the file (default: ../blood-private/backups next to the app)} {--keep=14 : Keep this many newest backups, delete older ones (0 = keep all)}')]
#[Description('Save the whole blood database to an .sql file')]
class BackupDatabase extends Command
{
    public function handle(): int
    {
        $dir = $this->option('to') ?: dirname(base_path()).'/blood-private/backups';
        if (! is_dir($dir) && ! mkdir($dir, 0700, true)) {
            $this->error("Cannot create {$dir}");

            return self::FAILURE;
        }
        $file = rtrim($dir, '/\\').'/blood-'.now()->format('Ymd-His').'.sql';
        $out = fopen($file, 'w');
        if (! $out) {
            $this->error("Cannot write {$file}");

            return self::FAILURE;
        }
        @chmod($file, 0600);

        $pdo = DB::connection()->getPdo();
        fwrite($out, '-- blood database backup '.now()->toIso8601String()."\nSET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS=0;\n\n");

        $tables = array_map(fn ($row) => array_values((array) $row)[0], DB::select("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'"));
        $total = 0;
        foreach ($tables as $table) {
            $create = (array) DB::selectOne("SHOW CREATE TABLE `{$table}`");
            fwrite($out, "DROP TABLE IF EXISTS `{$table}`;\n".array_values($create)[1].";\n");

            $count = 0;
            foreach (DB::table($table)->cursor() as $row) {
                $values = array_map(fn ($v) => $v === null ? 'NULL' : $pdo->quote((string) $v), (array) $row);
                fwrite($out, "INSERT INTO `{$table}` VALUES (".implode(',', $values).");\n");
                $count++;
            }
            fwrite($out, "\n");
            $total += $count;
            $this->line("{$table}: {$count}");
        }
        fwrite($out, "SET FOREIGN_KEY_CHECKS=1;\n");
        fclose($out);

        $this->info(count($tables)." tables, {$total} rows -> {$file}");
        $this->prune($dir, (int) $this->option('keep'));

        return self::SUCCESS;
    }

    /** Daily cron: keep the newest $keep files so the backups folder cannot fill the disk. */
    private function prune(string $dir, int $keep): void
    {
        if ($keep < 1) {
            return;
        }
        $files = glob(rtrim($dir, '/\\').'/blood-*.sql') ?: [];
        rsort($files); // names carry Ymd-His, so newest first
        foreach (array_slice($files, $keep) as $old) {
            @unlink($old);
        }
        if (count($files) > $keep) {
            $this->line('Removed '.(count($files) - $keep).' old backup(s).');
        }
    }
}
