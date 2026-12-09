<?php

namespace App\Console\Commands;

use App\Models\AuditLog;
use App\Models\User;
use App\Support\Blood;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

/**
 * Gives a phone number a staff role. Run members:sync first so alumni keep their member record;
 * a number nobody has used yet gets a new account (needs --name).
 */
#[Signature('blood:admin {phone : 01XXXXXXXXX}
    {--role=admin : admin, moderator or user (user removes staff rights)}
    {--name= : Name for a new account}')]
#[Description('Make a phone number an admin or moderator')]
class MakeAdmin extends Command
{
    public function handle(): int
    {
        $phone = Blood::normalizePhone((string) $this->argument('phone'));
        $role = (string) $this->option('role');
        if (! $phone) {
            $this->error('Not a Bangladesh mobile number.');

            return self::FAILURE;
        }
        if (! in_array($role, ['admin', 'moderator', 'user'], true)) {
            $this->error('Role must be admin, moderator or user.');

            return self::FAILURE;
        }

        $user = User::where('phone', $phone)->first();
        if (! $user) {
            $name = trim((string) $this->option('name'));
            if ($name === '') {
                $this->error("No account for {$phone}. Run members:sync first, or pass --name to create one.");

                return self::FAILURE;
            }
            $user = User::create(['phone' => $phone, 'name' => $name, 'source' => 'signup']);
        }

        $before = $user->role;
        $user->forceFill(['role' => $role])->save();
        AuditLog::record('user.role', $user, ['from' => $before, 'to' => $role, 'by' => 'console']);
        $this->info("{$user->name} ({$phone}) is now {$role}.");

        return self::SUCCESS;
    }
}
