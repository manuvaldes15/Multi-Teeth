<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Treatment extends Model
{
    use HasUuids;

    protected $fillable = ['tenant_id', 'name', 'description', 'type', 'default_price', 'duration_minutes', 'is_active'];

    protected function casts(): array
    {
        return ['default_price' => 'decimal:2', 'duration_minutes' => 'integer', 'is_active' => 'boolean'];
    }
}
