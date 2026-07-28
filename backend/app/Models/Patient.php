<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Patient extends Model
{
    use HasUuids, SoftDeletes;

    protected $fillable = [
        'tenant_id',
        'primary_doctor_id',
        'user_id',
        'first_name',
        'last_name',
        'dui',
        'birthdate',
        'sex',
        'phone',
        'email',
        'address',
        'photo_path',
        'dentition_type',
        'medical_notes',
        'status',
    ];

    protected function casts(): array
    {
        return ['birthdate' => 'date'];
    }

    protected $appends = ['full_name', 'age', 'suggested_dentition'];

    // ---------- Relaciones ----------
    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function primaryDoctor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'primary_doctor_id');
    }

    public function userAccount(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function contacts(): HasMany
    {
        return $this->hasMany(PatientContact::class);
    }

    public function guardianships(): HasMany
    {
        return $this->hasMany(Guardianship::class);
    }

    public function attachments(): HasMany
    {
        return $this->hasMany(PatientAttachment::class)->latest();
    }

    public function toothConditions(): HasMany
    {
        return $this->hasMany(ToothCondition::class);
    }

    public function dentalExams(): HasMany
    {
        return $this->hasMany(DentalExam::class)->latest('exam_date');
    }

    public function diseases(): HasMany
    {
        return $this->hasMany(PatientDisease::class);
    }

    public function treatments(): HasMany
    {
        return $this->hasMany(PatientTreatment::class)->latest();
    }

    public function budgets(): HasMany
    {
        return $this->hasMany(Budget::class)->latest();
    }

    public function appointments(): HasMany
    {
        return $this->hasMany(Appointment::class)->orderBy('starts_at');
    }

    // ---------- Accessors / helpers ----------
    public function getFullNameAttribute(): string
    {
        return trim("{$this->first_name} {$this->last_name}");
    }

    public function getAgeAttribute(): ?int
    {
        return $this->birthdate?->age;
    }

    /**
     * Dentición sugerida según la edad (el doctor puede sobrescribir con dentition_type):
     *  - < 6 años  → temporal (deciduous)
     *  - 6 a 12    → mixta
     *  - > 12      → permanente
     */
    public function getSuggestedDentitionAttribute(): string
    {
        $age = $this->age;
        if ($age === null) {
            return 'permanent';
        }
        if ($age < 6) {
            return 'deciduous';
        }
        if ($age <= 12) {
            return 'mixed';
        }

        return 'permanent';
    }
}
