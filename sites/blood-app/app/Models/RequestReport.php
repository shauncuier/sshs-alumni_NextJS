<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Someone flagged a request as fake, asking for money, wrong or abusive.
 *
 * @property int $id
 * @property int $request_id
 * @property string $reason
 * @property string|null $note
 */
class RequestReport extends Model
{
    public const REASONS = ['fake', 'money', 'wrong', 'abuse', 'other'];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['resolved_at' => 'datetime'];
    }

    public function request(): BelongsTo
    {
        return $this->belongsTo(BloodRequest::class, 'request_id');
    }
}
