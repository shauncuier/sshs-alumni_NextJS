<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/**
 * @property int $id
 * @property string $code
 * @property int|null $requester_id
 * @property string $patient_group
 * @property int $units
 * @property int $units_received
 * @property string $hospital
 * @property string $district
 * @property \Carbon\CarbonImmutable $needed_by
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
