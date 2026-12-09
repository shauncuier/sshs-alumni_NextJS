<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $user_id
 * @property \Carbon\CarbonImmutable $donated_on
 * @property string $source reported | request | camp | admin | legacy
 */
class Donation extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['donated_on' => 'immutable_date'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function request(): BelongsTo
    {
        return $this->belongsTo(BloodRequest::class, 'request_id');
    }

    public function camp(): BelongsTo
    {
        return $this->belongsTo(Camp::class);
    }
}
