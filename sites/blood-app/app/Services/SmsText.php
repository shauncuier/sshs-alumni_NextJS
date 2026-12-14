<?php

namespace App\Services;

use App\Models\BloodRequest;
use App\Models\User;
use App\Support\Districts;

/** The texts the platform sends; each fits one 160-character part. */
final class SmsText
{
    private const BRAND = 'ExSabujian Blood';

    /**
     * Must match the OTP template approved by BulkSMSBD word for word ("Your {Brand} OTP is XXXX",
     * brand ExSabujian, 4 digits). Any other text is accepted by the gateway but never delivered.
     */
    public static function otp(string $code): string
    {
        return 'Your '.config('blood.otp.brand', 'ExSabujian')." OTP is $code";
    }

    /** To a donor: who needs what, and the link to answer. */
    public static function request(BloodRequest $r, string $token): string
    {
        $what = match ($r->component) {
            'red_cells' => 'red cells',
            'platelets' => 'platelets',
            'plasma' => 'plasma',
            default => 'blood',
        };
        $head = self::BRAND.': '.($r->urgency === 'critical' ? 'URGENT ' : '').$r->patient_group.' '.$what.' needed at ';
        $tail = ', '.$r->units.' bag'.($r->units > 1 ? 's' : '').' by '.$r->needed_by->format('j M').'. Can you give? '.self::host().'/r/'.$r->code.'/'.$token;

        return self::fit($head, Sms::ascii($r->hospital), Districts::english($r->district), $tail);
    }

    /** To the person who asked: a donor said yes. */
    public static function matched(BloodRequest $r, User $donor): string
    {
        $name = mb_substr(Sms::ascii($donor->name), 0, 30);
        $batch = $donor->batch ? ' (SSC '.$donor->batch.')' : '';

        return substr(self::BRAND.': '.$name.$batch.' can give '.$r->patient_group.'. Call '.$donor->phone.'. Details: '.self::host().'/r/'.$r->code, 0, 160);
    }

    /** To the person who asked, when the request ends without being marked done. */
    public static function closing(BloodRequest $r): string
    {
        return self::BRAND.': did you get the '.$r->patient_group.' blood? Please mark it here so donors are not called: '.self::host().'/r/'.$r->code;
    }

    public static function campReminder(string $title, \DateTimeInterface $at, string $venue): string
    {
        return substr(self::BRAND.': reminder - '.Sms::ascii($title).', '.$at->format('j M g:i A').' at '.Sms::ascii($venue).'. Eat well, drink water. Thank you!', 0, 160);
    }

    private static function host(): string
    {
        return preg_replace('#^https?://#', '', rtrim((string) config('app.url'), '/'));
    }

    private static function fit(string $head, string $place, string $district, string $tail): string
    {
        $where = $place !== '' ? $place.', '.$district : $district;
        $room = 160 - strlen($head) - strlen($tail);
        if (strlen($where) > $room) {
            $where = $room > 8 ? rtrim(substr($where, 0, $room - 3)).'...' : substr($district, 0, max(0, $room));
        }

        return substr($head.$where.$tail, 0, 160);
    }
}
