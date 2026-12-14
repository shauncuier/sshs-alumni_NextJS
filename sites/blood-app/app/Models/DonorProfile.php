<?php

namespace App\Models;

use App\Support\Blood;
use App\Support\Districts;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property int $user_id
 * @property string $blood_group
 * @property string|null $district
 * @property string|null $area
 * @property bool $available
 * @property bool $opted_out
 * @property bool $show_on_board
 * @property CarbonInterface|null $last_donated
 * @property CarbonInterface|null $verified_at
 * @property CarbonInterface|null $consented_at
 * @property bool $member_active
 * @property-read User $user
 */
class DonorProfile extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'available' => 'boolean',
            'opted_out' => 'boolean',
            'show_on_board' => 'boolean',
            'member_active' => 'boolean',
            'last_donated' => 'immutable_date',
            'verified_at' => 'datetime',
            'consented_at' => 'datetime',
            'synced_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function donations(): HasMany
    {
        return $this->hasMany(Donation::class, 'user_id', 'user_id');
    }

    /** Listed at all: verified, not left, member still verified on the main site. */
    public function scopeListed(Builder $q): Builder
    {
        return $q->whereNotNull('verified_at')->where('opted_out', false)->where('member_active', true);
    }

    /** Can be asked today: listed, not paused, rested since the last donation. */
    public function scopeReady(Builder $q): Builder
    {
        $cutoff = CarbonImmutable::today()->subDays(Blood::gapDays())->toDateString();

        return $q->listed()->where('available', true)
            ->where(fn ($w) => $w->whereNull('last_donated')->orWhere('last_donated', '<=', $cutoff));
    }

    public function isListed(): bool
    {
        return $this->verified_at !== null && ! $this->opted_out && $this->member_active;
    }

    public function isReady(): bool
    {
        return $this->isListed() && $this->available && Blood::isRested($this->last_donated);
    }

    public function nextEligibleDate(): ?CarbonImmutable
    {
        return Blood::nextEligibleDate($this->last_donated);
    }

    /** Area plus district for lists ("Sitakunda, চট্টগ্রাম"). */
    public function place(): string
    {
        $district = Districts::bangla($this->district);
        $area = trim((string) $this->area);
        if ($district === '' || $area === '' || str_contains(mb_strtolower($area), mb_strtolower(Districts::english($this->district)))) {
            return $area !== '' ? $area : $district;
        }

        return $area.', '.$district;
    }

    /** Sets last_donated from the newest donation on record. */
    public function refreshLastDonated(): void
    {
        $newest = Donation::where('user_id', $this->user_id)->max('donated_on');
        $this->last_donated = $newest ? CarbonImmutable::parse($newest) : null;
        $this->save();
    }
}
