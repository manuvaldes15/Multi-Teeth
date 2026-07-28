<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, HasUuids, Notifiable, SoftDeletes;

    protected $fillable = [
        'tenant_id',
        'email',
        'password',
        'first_name',
        'last_name',
        'sex',
        'dui',
        'phone',
        'avatar_url',
        'status',
        'is_system_admin',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password_changed_at' => 'datetime',
            'last_login_at' => 'datetime',
            'password' => 'hashed',
            'is_system_admin' => 'boolean',
        ];
    }

    // ---------- Relaciones ----------

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class, 'role_user')
            ->withPivot('assigned_at');
    }

    public function passwordResets()
    {
        return $this->hasMany(PasswordReset::class);
    }

    // ---------- Relaciones clínicas ----------

    /** Ficha de paciente vinculada a esta cuenta (si el usuario es paciente). */
    public function patientProfile()
    {
        return $this->hasOne(Patient::class, 'user_id');
    }

    /** Tutelas: pacientes dependientes que este usuario (responsable) puede ver/gestionar. */
    public function guardianships()
    {
        return $this->hasMany(Guardianship::class);
    }

    /** Pacientes para los que este usuario es el doctor responsable. */
    public function treatingPatients()
    {
        return $this->hasMany(Patient::class, 'primary_doctor_id');
    }

    /** ¿Es doctor (dueño o asociado)? */
    public function isClinician(): bool
    {
        return $this->is_system_admin || $this->hasRole('owner') || $this->hasRole('doctor');
    }

    // ---------- Helpers de autorización ----------

    public function hasRole(string $slug): bool
    {
        return $this->roles->contains('slug', $slug);
    }

    /**
     * Todos los slugs de permisos del usuario (agregados desde sus roles).
     *
     * @return array<int, string>
     */
    public function permissionSlugs(): array
    {
        return $this->roles
            ->flatMap(fn (Role $role) => $role->permissions->pluck('slug'))
            ->unique()
            ->values()
            ->all();
    }

    public function hasPermission(string $slug): bool
    {
        // El Admin del Sistema tiene acceso total.
        if ($this->is_system_admin) {
            return true;
        }

        return in_array($slug, $this->permissionSlugs(), true);
    }

    public function fullName(): string
    {
        return trim("{$this->first_name} {$this->last_name}");
    }
}
