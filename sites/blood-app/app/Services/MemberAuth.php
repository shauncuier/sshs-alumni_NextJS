<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

/**
 * Checks a main-site (www.exsabujian.org) email and password against the "members"
 * connection: the TiDB standby on the server, read-only. Only SELECT runs there and the
 * password hash never leaves this method.
 */
class MemberAuth
{
    /**
     * The main-site account for these credentials, or null when the email is unknown,
     * the password is wrong or the account is disabled. Throws when the database is down.
     *
     * @return null|object{profile_id: ?string, fullName: ?string, fullNameBn: ?string, sscBatch: mixed, phone: ?string, verified: bool}
     */
    public function attempt(string $email, string $password): ?object
    {
        $row = DB::connection('members')->selectOne(
            'SELECT u.passwordHash, u.disabledAt, p.id AS profile_id, p.fullName, p.fullNameBn, p.sscBatch, p.phone, p.verificationStatus
             FROM `User` u LEFT JOIN AlumniProfile p ON p.userId = u.id
             WHERE LOWER(u.email) = ? LIMIT 1',
            [strtolower(trim($email))],
        );
        // Same work for an unknown email, so timing does not tell who has an account.
        $hash = $row->passwordHash ?? '$2y$12$'.str_repeat('a', 53);
        $ok = password_verify($password, (string) $hash);
        if (! $row || ! $ok || $row->disabledAt !== null) {
            return null;
        }

        return (object) [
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
