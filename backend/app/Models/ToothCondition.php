<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ToothCondition extends Model
{
    use HasUuids;

    protected $fillable = [
        'patient_id', 'exam_id', 'tooth_number', 'condition_id',
        'surface_id', 'state_id', 'notes', 'resolved_at', 'created_by',
    ];

    protected function casts(): array
    {
        return ['resolved_at' => 'datetime'];
    }

    public function condition(): BelongsTo
    {
        return $this->belongsTo(DentalCondition::class, 'condition_id');
    }

    public function surface(): BelongsTo
    {
        return $this->belongsTo(ToothSurface::class, 'surface_id');
    }

    public function state(): BelongsTo
    {
        return $this->belongsTo(ConditionState::class, 'state_id');
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }
}
