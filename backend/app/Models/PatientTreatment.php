<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PatientTreatment extends Model
{
    use HasUuids;

    protected $fillable = [
        'patient_id', 'treatment_id', 'doctor_id', 'appointment_id', 'name', 'tooth_number',
        'surface_id', 'price', 'status', 'performed_at', 'notes', 'created_by',
    ];

    protected function casts(): array
    {
        return ['price' => 'decimal:2', 'performed_at' => 'date'];
    }

    public function treatment(): BelongsTo
    {
        return $this->belongsTo(Treatment::class);
    }

    public function surface(): BelongsTo
    {
        return $this->belongsTo(ToothSurface::class, 'surface_id');
    }

    public function doctor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'doctor_id');
    }
}
