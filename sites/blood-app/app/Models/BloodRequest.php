<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/**
 * @property int $id
 * @property string $code
 * @property int|null $requester_id
 * @property string|null $patient_name
 * @property string $patient_group
 * @property string $component
 * @property string $urgency
 * @property string|null $relationship
 * @property string|null $alt_phone
 * @property int $units
 * @property int $units_received
 * @property string $hospital
 * @property string $district
 * @property CarbonImmutable $needed_by
 * @property string $contact_name
 * @property string $contact_phone
 * @property string|null $note
 * @property int|null $target_user_id
 * @property string $status
 * @property int $escalation_level
 */
class BloodRequest extends Model
{
    public const ACTIVE = ['open', 'matched'];

    public const COMPONENTS = ['whole', 'red_cells', 'platelets', 'plasma'];

    public const URGENCIES = ['critical', 'urgent', 'planned'];

    /** Shown to people as EXB-AB12CD; the URL keeps the bare code. */
    public const REF_PREFIX = 'EXB-';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'needed_by' => 'immutable_date',
            'last_escalated_at' => 'datetime',
            'closed_at' => 'datetime',
        ];
    }

    public static function newCode(): string
    {
        do {
            // No 0/O/1/I: easy to read out on the phone.
            $code = substr(str_shuffle(str_repeat('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 3)), 0, 6);
        } while (self::where('code', $code)->exists());

        return $code;
    }

    public function reference(): string
    {
        return self::REF_PREFIX.$this->code;
    }

    /** "EXB-ab12cd", "exb ab12cd" or "AB12CD" -> "AB12CD" (null when it cannot be a code). */
    public static function codeFromReference(string $ref): ?string
    {
        $code = strtoupper((string) preg_replace('/[^A-Za-z0-9]/', '', $ref));
        if (str_starts_with($code, 'EXB') && strlen($code) > 6) {
            $code = substr($code, 3);
        }

        return preg_match('/^[A-Z0-9]{6,8}$/', $code) ? $code : null;
    }

    public function reports(): HasMany
    {
        return $this->hasMany(RequestReport::class, 'request_id');
    }

    public function getRouteKeyName(): string
    {
        return 'code';
    }

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requester_id');
    }

    public function target(): BelongsTo
    {
        return $this->belongsTo(User::class, 'target_user_id');
    }

    public function bank(): BelongsTo
    {
        return $this->belongsTo(BloodBank::class, 'bank_id');
    }

    public function notifications(): HasMany
    {
        return $this->hasMany(RequestNotification::class, 'request_id');
    }

    public function responses(): HasMany
    {
        return $this->hasMany(RequestResponse::class, 'request_id');
    }

    public function scopeActive(Builder $q): Builder
    {
        return $q->whereIn('status', self::ACTIVE);
    }

    public function isActive(): bool
    {
        return in_array($this->status, self::ACTIVE, true);
    }

    public function isOwnedBy(?User $user): bool
    {
        return $user !== null && ($user->id === $this->requester_id || $user->phone === $this->contact_phone);
    }

    public static function newToken(): string
    {
        return Str::random(6);
    }
}
