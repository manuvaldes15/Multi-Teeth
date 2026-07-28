<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PatientContact extends Model
{
    use HasUuids;

    protected $fillable = ['patient_id', 'name', 'relationship', 'phone', 'email', 'is_emergency'];

    protected function casts(): array
    {
        return ['is_emergency' => 'boolean'];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }
}
