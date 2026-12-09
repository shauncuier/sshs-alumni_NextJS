<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CampRegistration extends Model
{
    protected $guarded = ['id'];

    public function camp(): BelongsTo
    {
        return $this->belongsTo(Camp::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
