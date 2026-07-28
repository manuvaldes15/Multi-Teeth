<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PatientDisease extends Model
{
    use HasUuids;

    protected $fillable = ['patient_id', 'disease_id', 'notes', 'diagnosed_at'];

    protected function casts(): array
    {
        return ['diagnosed_at' => 'date'];
    }

    public function disease(): BelongsTo
    {
        return $this->belongsTo(Disease::class);
    }
}
