<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

/** Admin-editable values (SMS caps, escalation minutes, site banner); config/blood.php holds defaults. */
class Setting extends Model
{
    protected $primaryKey = 'key';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $guarded = [];

    public const DEFAULTS = [
        'sms_per_request' => 'blood.sms.per_request',
        'sms_daily_cap' => 'blood.sms.daily_cap',
        'escalate_after_minutes' => 'blood.requests.escalate_after_minutes',
        'banner' => null,
    ];

    public static function get(string $key): mixed
    {
        $all = Cache::remember('blood.settings', 300, fn () => self::pluck('value', 'key')->all());
        if (array_key_exists($key, $all) && $all[$key] !== null && $all[$key] !== '') {
            return $all[$key];
        }
        $cfg = self::DEFAULTS[$key] ?? null;

        return $cfg ? config($cfg) : null;
    }

    public static function int(string $key): int
    {
        return (int) self::get($key);
    }

    public static function put(string $key, ?string $value): void
    {
        self::updateOrCreate(['key' => $key], ['value' => $value]);
        Cache::forget('blood.settings');
    }
}
