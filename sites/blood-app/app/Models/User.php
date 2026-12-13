<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

/**
 * Someone who signs in: an alumni member (source "member", copied by members:sync) or a sign-up.
 *
 * @property int $id
 * @property string $phone
 * @property string|null $email
 * @property string $name
 * @property string|null $name_bn
 * @property int|null $batch
 * @property string|null $member_id
 * @property string $source
 * @property string $role
 * @property-read DonorProfile|null $donorProfile
 */
class User extends Authenticatable
{
    use Notifiable;

    protected $guarded = ['id'];

    protected $hidden = ['remember_token'];

    protected function casts(): array
    {
        return [
            'phone_verified_at' => 'datetime',
            'email_verified_at' => 'datetime',
            'batch' => 'integer',
        ];
    }

    /**
     * There is no password column (sign-in is by SMS code or email link). Laravel's
     * remember-me cookie refuses any user whose password is not a string, which ended
     * every sign-in when the 2-hour session did. An empty string keeps the cookie valid;
     * signing out still kills it because logout replaces the remember token.
     */
    public function getAuthPassword(): string
    {
        return '';
    }

    public function donorProfile(): HasOne
    {
        return $this->hasOne(DonorProfile::class);
    }

    public function donations(): HasMany
    {
        return $this->hasMany(Donation::class)->orderByDesc('donated_on');
    }

    public function bloodRequests(): HasMany
    {
        return $this->hasMany(BloodRequest::class, 'requester_id');
    }

    public function isMember(): bool
    {
        return $this->source === 'member';
    }

    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }

    public function isStaff(): bool
    {
        return in_array($this->role, ['admin', 'moderator'], true);
    }

    /** Bangla name with the English one, or the English name alone. */
    public function displayName(): string
    {
        return $this->name_bn ? $this->name_bn.' ('.$this->name.')' : $this->name;
    }

    /** What the frontend may know about the signed-in user. */
    public function toAuthArray(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'name_bn' => $this->name_bn,
            'phone' => $this->phone,
            'email' => $this->email,
            'batch' => $this->batch,
            'role' => $this->role,
            'is_member' => $this->isMember(),
            'is_donor' => $this->donorProfile !== null,
        ];
    }
}
