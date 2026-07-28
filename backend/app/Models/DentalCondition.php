<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class DentalCondition extends Model
{
    use HasUuids;

    protected $fillable = ['tenant_id', 'name', 'code', 'color', 'applies_to', 'has_state', 'is_system', 'sort'];

    protected function casts(): array
    {
        return ['has_state' => 'boolean', 'is_system' => 'boolean'];
    }
}
