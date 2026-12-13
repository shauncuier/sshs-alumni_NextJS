<?php

namespace App\Services;

use App\Support\Blood;
use Illuminate\Support\Facades\DB;

/**
 * Checks a main-site (www.exsabujian.org) email or mobile number and password against the "members"
 * connection: the TiDB standby on the server, read-only. Only SELECT runs there and the
 * password hash never leaves this method.
 */
class MemberAuth
{
    /**
     * The main-site account for these credentials, or null when the login is unknown,
     * the password is wrong or the account is disabled. Throws when the database is down.
     *
     * $login is an email, or a mobile number matched like the main site does: by its last
     * ten digits, and only when exactly one profile has it.
     *
     * @return null|object{email: string, profile_id: ?string, fullName: ?string, fullNameBn: ?string, sscBatch: mixed, phone: ?string, verified: bool}
     */
    public function attempt(string $login, string $password): ?object
    {
        $select = 'SELECT u.email, u.passwordHash, u.disabledAt, p.id AS profile_id, p.fullName, p.fullNameBn, p.sscBatch, p.phone, p.verificationStatus
             FROM `User` u LEFT JOIN AlumniProfile p ON p.userId = u.id';
        $row = null;
        if (str_contains($login, '@')) {
            $row = DB::connection('members')->selectOne($select.' WHERE LOWER(u.email) = ? LIMIT 1', [strtolower(trim($login))]);
        } elseif ($phone = Blood::normalizePhone($login)) {
            $last10 = substr($phone, 1);
            $rows = array_values(array_filter(
                DB::connection('members')->select($select.' WHERE p.phone LIKE ? LIMIT 5', ['%'.$last10]),
                fn ($r) => str_ends_with(preg_replace('/\D/', '', (string) $r->phone), $last10),
            ));
            $row = count($rows) === 1 ? $rows[0] : null;
        }
        // Same work for an unknown email, so timing does not tell who has an account.
        $hash = $row->passwordHash ?? '$2y$12$'.str_repeat('a', 53);
        $ok = password_verify($password, (string) $hash);
        if (! $row || ! $ok || $row->disabledAt !== null) {
            return null;
        }

        return (object) [
            'email' => strtolower(trim((string) $row->email)),
            'profile_id' => $row->profile_id,
            'fullName' => $row->fullName,
            'fullNameBn' => $row->fullNameBn,
            'sscBatch' => $row->sscBatch,
            'phone' => $row->phone,
            // Only a profile the main site has checked (SSC from this school) is a member.
            'verified' => $row->profile_id !== null && $row->verificationStatus === 'VERIFIED',
        ];
    }
}
