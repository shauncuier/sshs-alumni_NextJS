<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Manage links the old app emailed: manage.php?t=<key>.<hmac40>, key "d<id>" (sign-up) or "m<uuid>" (member).
 * The HMAC covers "<key>:<token_version>" with the old app's secret.
 */
final class LegacyLinks
{
    public static function userFor(string $token): ?User
    {
        $secret = (string) config('blood.legacy_secret');
        if ($secret === '' || ! preg_match('/^([dm])([0-9a-f-]{1,36})\.([0-9a-f]{40})$/', $token, $m)) {
            return null;
        }
        [, $kind, $id, $mac] = $m;

        if ($kind === 'd') {
            if (! Schema::hasTable('legacy_donors')) {
                return null;
            }
            $row = DB::table('legacy_donors')->where('id', (int) $id)->first();
            $version = $row?->token_version;
            $user = $row ? User::where('phone', Blood::normalizePhone($row->phone))->first() : null;
        } else {
            $row = Schema::hasTable('legacy_member_prefs') ? DB::table('legacy_member_prefs')->where('member_id', $id)->first() : null;
            $version = $row?->token_version ?? 1;
            $user = User::where('member_id', $id)->first();
        }
        if (! $user || $version === null) {
            return null;
        }
        $expected = substr(hash_hmac('sha256', $kind.$id.':'.$version, $secret), 0, 40);

        return hash_equals($expected, $mac) ? $user : null;
    }
}
