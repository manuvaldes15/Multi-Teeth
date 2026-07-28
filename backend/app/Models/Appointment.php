<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Appointment extends Model
{
    use HasUuids;

    protected $fillable = [
        'tenant_id', 'patient_id', 'doctor_id', 'created_by',
        'starts_at', 'ends_at', 'reason', 'status', 'estimated_cost', 'notes',
        'google_event_id', 'google_calendar_id',
    ];

    protected function casts(): array
    {
        return ['starts_at' => 'datetime', 'ends_at' => 'datetime', 'estimated_cost' => 'decimal:2'];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function doctor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'doctor_id');
    }

    public function treatments(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(PatientTreatment::class, 'appointment_id');
    }

    /** Recalcula costo (suma de precios) y fin (inicio + suma de duraciones de tratamientos). */
    public function recalcFromTreatments(): void
    {
        $items = $this->treatments()->with('treatment:id,duration_minutes')->get();
        $this->estimated_cost = $items->sum(fn ($t) => (float) $t->price);
        $minutes = $items->sum(fn ($t) => $t->treatment?->duration_minutes ?? 30);
        if ($minutes > 0 && $this->starts_at) {
            $this->ends_at = $this->starts_at->copy()->addMinutes($minutes);
        }
        $this->save();
    }
}
