<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Camp extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['starts_at' => 'datetime', 'ends_at' => 'datetime', 'published' => 'boolean', 'reminded_at' => 'datetime'];
    }

    public function registrations(): HasMany
    {
        return $this->hasMany(CampRegistration::class);
    }
}
