<?php

namespace App\Support;

use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;

/** Blood groups, donor matching, phone numbers and the donation gap. */
final class Blood
{
    /** Blood groups in display order. */
    public const GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

    /**
     * Donor groups matched to a patient: the same group only (association rule since
     * 2026-12-14; the hospital crossmatch decides anything wider).
     *
     * @return list<string>
     */
    public static function donorGroupsFor(string $patient): array
    {
        return self::isGroup($patient) ? [$patient] : [];
    }

    public static function isGroup(?string $group): bool
    {
        return in_array($group, self::GROUPS, true);
    }

    /** "A+" from "a +", "A Positive", "A(+ve)"; null when it is not a group. */
    public static function normalizeGroup(?string $raw): ?string
    {
        $t = strtoupper(preg_replace('/\s+/', '', (string) $raw) ?? '');
        $t = str_replace(['POSITIVE', '(+VE)', '+VE', 'POS'], '+', $t);
        $t = str_replace(['NEGATIVE', '(-VE)', '-VE', 'NEG', '−'], '-', $t);

        return self::isGroup($t) ? $t : null;
    }

    public static function asciiDigits(string $s): string
    {
        return strtr($s, ['০' => '0', '১' => '1', '২' => '2', '৩' => '3', '৪' => '4', '৫' => '5', '৬' => '6', '৭' => '7', '৮' => '8', '৯' => '9']);
    }

    /** Bangladesh mobile number as 01XXXXXXXXX, or null when it is not one. */
    public static function normalizePhone(?string $raw): ?string
    {
        $p = preg_replace('/[\s\-().]/', '', self::asciiDigits(trim((string) $raw)));
        if (! preg_match('/^(?:\+?88)?(01[3-9]\d{8})$/', (string) $p, $m)) {
            return null;
        }

        return $m[1];
    }

    /** 017XX-XXX123: enough to recognise a number without showing it. */
    public static function maskPhone(string $phone): string
    {
        return substr($phone, 0, 3).'XX-XXX'.substr($phone, -3);
    }

    public static function gapDays(): int
    {
        return (int) config('blood.gap_days', 120);
    }

    /** Date a donor may give again, or null when they may already. */
    public static function nextEligibleDate(?CarbonInterface $lastDonated): ?CarbonImmutable
    {
        if ($lastDonated === null) {
            return null;
        }
        $next = CarbonImmutable::parse($lastDonated)->startOfDay()->addDays(self::gapDays());

        return $next->lessThanOrEqualTo(CarbonImmutable::today()) ? null : $next;
    }

    public static function isRested(?CarbonInterface $lastDonated): bool
    {
        return self::nextEligibleDate($lastDonated) === null;
    }
}
