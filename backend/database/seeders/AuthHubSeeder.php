<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AuthHubSeeder extends Seeder
{
    /**
     * Estado inicial LIMPIO: 1 clínica base, catálogo de permisos, roles y UN solo usuario admin.
     * Idempotente: se puede correr varias veces sin duplicar.
     */
    public function run(): void
    {
        // ---------- 1. Clínica base ----------
        // (Necesaria para poder registrar pacientes; el admin puede trabajar aquí.)
        $clinica = Tenant::updateOrCreate(
            ['slug' => 'principal'],
            ['name' => 'Clínica Principal', 'status' => 'active']
        );

        // ---------- 2. Catálogo de permisos (globales del sistema) ----------
        $permissionCatalog = [
            'dashboard.view' => 'Ver dashboard',
            'profile.edit' => 'Editar perfil propio',
            'users.view' => 'Ver usuarios',
            'users.create' => 'Crear usuarios',
            'users.edit' => 'Editar usuarios',
            'users.block' => 'Bloquear/desbloquear usuarios',
            'users.change_password' => 'Cambiar contraseña de usuarios',
            'roles.view' => 'Ver roles',
            'roles.manage' => 'Gestionar roles',
            'permissions.view' => 'Ver permisos',
            'permissions.manage' => 'Gestionar permisos',
            'audit.view' => 'Ver auditoría',
            'patients.view' => 'Ver pacientes',
            'patients.create' => 'Crear pacientes',
            'patients.edit' => 'Editar pacientes',
            'patients.delete' => 'Eliminar pacientes',
            'patients.access' => 'Gestionar accesos/responsables del paciente',
            'odontogram.view' => 'Ver odontograma',
            'odontogram.edit' => 'Editar odontograma',
            'conditions.manage' => 'Gestionar condiciones dentales',
            'diseases.manage' => 'Gestionar enfermedades',
            'treatments.manage' => 'Gestionar tratamientos',
            'budgets.view' => 'Ver presupuestos',
            'budgets.manage' => 'Gestionar presupuestos',
            'appointments.view' => 'Ver citas',
            'appointments.create' => 'Crear citas',
            'appointments.manage' => 'Gestionar citas',
            'calendar.connect' => 'Conectar Google Calendar',
            'portal.view' => 'Portal del paciente/responsable',
            'clinics.manage' => 'Gestionar clínicas',
        ];

        $permissions = [];
        foreach ($permissionCatalog as $slug => $name) {
            $permissions[$slug] = Permission::updateOrCreate(
                ['tenant_id' => null, 'slug' => $slug],
                ['name' => $name, 'is_system' => true]
            );
        }

        $ids = fn (array $slugs) => collect($slugs)->map(fn ($s) => $permissions[$s]->id)->all();

        // ---------- 3. Roles base ----------
        $clinicalStaff = [
            'dashboard.view', 'profile.edit',
            'patients.view', 'patients.create', 'patients.edit',
            'odontogram.view', 'odontogram.edit',
            'diseases.manage', 'treatments.manage',
            'budgets.view', 'budgets.manage',
            'appointments.view', 'appointments.create', 'appointments.manage',
            'calendar.connect',
        ];

        $roleDefinitions = [
            'admin' => [
                'name' => 'Administrador',
                'description' => 'Control total del sistema y de todas las clínicas.',
                'permissions' => array_keys($permissionCatalog),
            ],
            'owner' => [
                'name' => 'Doctor Dueño',
                'description' => 'Dueño de la clínica: administra su personal y todos sus pacientes.',
                'permissions' => array_merge($clinicalStaff, [
                    'users.view', 'users.create', 'users.edit', 'users.block', 'users.change_password',
                    'roles.view', 'audit.view', 'patients.delete', 'patients.access', 'conditions.manage',
                    'clinics.manage',
                ]),
            ],
            'doctor' => [
                'name' => 'Doctor',
                'description' => 'Doctor asociado a una clínica: atiende a sus pacientes.',
                'permissions' => array_merge($clinicalStaff, ['patients.access']),
            ],
            'auditor' => [
                'name' => 'Auditor',
                'description' => 'Solo lectura: consulta pacientes, presupuestos, citas y auditoría.',
                'permissions' => [
                    'dashboard.view', 'profile.edit', 'patients.view', 'odontogram.view',
                    'budgets.view', 'appointments.view', 'audit.view',
                ],
            ],
            'end_user' => [
                'name' => 'Paciente / Responsable',
                'description' => 'Portal: ve el odontograma, tratamientos y presupuestos propios (o de sus dependientes) y crea citas.',
                'permissions' => ['dashboard.view', 'profile.edit', 'portal.view', 'appointments.create'],
            ],
            'guest' => [
                'name' => 'Invitado',
                'description' => 'Solo lectura de información pública, sin registro.',
                'permissions' => [],
            ],
        ];

        $roles = [];
        foreach ($roleDefinitions as $slug => $def) {
            $role = Role::updateOrCreate(
                ['tenant_id' => null, 'slug' => $slug],
                ['name' => $def['name'], 'description' => $def['description'], 'is_system' => true]
            );
            $role->permissions()->sync($ids($def['permissions']));
            $roles[$slug] = $role;
        }

        // ---------- 4. Único usuario: Administrador del sistema ----------
        $admin = User::updateOrCreate(
            ['tenant_id' => $clinica->id, 'email' => 'manuel.valdes@catolica.edu.sv'],
            [
                'first_name' => 'Manuel',
                'last_name' => 'Valdés',
                'sex' => 'M',
                'is_system_admin' => true,
                'password' => Hash::make('SecurePass123!'),
                'status' => 'active',
                'password_changed_at' => now(),
            ]
        );
        $admin->roles()->sync([$roles['admin']->id]);

        $this->command?->info('AuthHub: estado limpio con 1 clínica, roles/permisos y 1 admin (manuel.valdes@catolica.edu.sv).');
    }
}
