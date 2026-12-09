<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A donor who was told about a request; the token in their SMS/email link lets them answer without signing in.
 *
 * @property int $request_id
 * @property int $user_id
 * @property string $token
 */
class RequestNotification extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['by_sms' => 'boolean', 'by_email' => 'boolean', 'opened_at' => 'datetime'];
    }

    public function request(): BelongsTo
    {
        return $this->belongsTo(BloodRequest::class, 'request_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
