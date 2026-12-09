<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BloodBank extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['phones' => 'array', 'is_24h' => 'boolean', 'verified' => 'boolean', 'active' => 'boolean'];
    }
}
