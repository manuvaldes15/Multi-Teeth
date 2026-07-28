<?php

namespace App\Http\Controllers\Clinical;

use App\Http\Controllers\Controller;
use App\Http\Resources\PatientResource;
use App\Models\Patient;
use App\Models\Role;
use App\Models\User;
use App\Support\AuditLogger;
use App\Support\Concerns\ScopesToTenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class PatientFamilyController extends Controller
{
    use ScopesToTenant;

    /**
     * Crea una cuenta de acceso (portal) para el paciente y la vincula como su login propio.
     * Sirve tanto para el "padre" como para un hijo que crece y se vuelve independiente.
     */
    public function createAccount(Request $request, string $patientId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);

        if ($patient->user_id) {
            throw ValidationException::withMessages(['account' => ['Este paciente ya tiene cuenta de acceso.']]);
        }

        $data = $request->validate([
            'email' => ['required', 'email', 'max:150'],
            'password' => ['nullable', Password::min(8)->mixedCase()->numbers()],
        ]);

        // Email único dentro de la clínica.
        if (User::where('tenant_id', $patient->tenant_id)->where('email', $data['email'])->exists()) {
            throw ValidationException::withMessages(['email' => ['Ya existe una cuenta con este correo en la clínica.']]);
        }

        // Si no se define contraseña, se genera una temporal y se devuelve para compartirla.
        $generated = null;
        $password = $data['password'] ?? null;
        if (! $password) {
            $generated = Str::password(10);
            $password = $generated;
        }

        $user = User::create([
            'tenant_id' => $patient->tenant_id,
            'email' => $data['email'],
            'password' => Hash::make($password),
            'first_name' => $patient->first_name,
            'last_name' => $patient->last_name,
            'sex' => $patient->sex,
            'status' => 'active',
            'password_changed_at' => now(),
        ]);

        $endUser = Role::whereNull('tenant_id')->where('slug', 'end_user')->first();
        if ($endUser) {
            $user->roles()->sync([$endUser->id]);
        }

        $patient->update(['user_id' => $user->id, 'email' => $patient->email ?? $data['email']]);

        AuditLogger::log('patient_account_created', $request->user(), 'Patient', $patient->id, ['email' => $data['email']]);

        return response()->json([
            'success' => true,
            'message' => 'Cuenta de acceso creada.',
            'data' => ['email' => $data['email'], 'temporary_password' => $generated],
        ], 201);
    }

    /** Hijos/dependientes: pacientes que gestiona la cuenta de este paciente. */
    public function dependents(Request $request, string $patientId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);
        if (! $patient->user_id) {
            return response()->json(['success' => true, 'data' => []]);
        }

        $childIds = \App\Models\Guardianship::where('user_id', $patient->user_id)->pluck('patient_id');
        $children = Patient::whereIn('id', $childIds)->get()->map(fn ($c) => [
            'id' => $c->id,
            'full_name' => $c->full_name,
            'age' => $c->age,
            'has_account' => ! is_null($c->user_id),
        ]);

        return response()->json(['success' => true, 'data' => $children]);
    }

    /**
     * Agrega un hijo/dependiente: crea el paciente niño y lo vincula a la cuenta del padre.
     * El padre debe tener cuenta de acceso.
     */
    public function addDependent(Request $request, string $patientId): JsonResponse
    {
        $parent = $this->patient($request, $patientId);

        if (! $parent->user_id) {
            throw ValidationException::withMessages([
                'account' => ['Primero crea la cuenta de acceso del responsable para poder asignarle dependientes.'],
            ]);
        }

        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'birthdate' => ['nullable', 'date', 'before_or_equal:today'],
            'sex' => ['nullable', Rule::in(['M', 'F', 'O'])],
            'dui' => ['nullable', 'string', 'max:20'],
            'relationship' => ['nullable', 'string', 'max:40'],
        ]);

        $child = new Patient([
            'tenant_id' => $parent->tenant_id,
            'primary_doctor_id' => $parent->primary_doctor_id,
            'first_name' => $data['first_name'],
            'last_name' => $data['last_name'],
            'birthdate' => $data['birthdate'] ?? null,
            'sex' => $data['sex'] ?? null,
            'dui' => $data['dui'] ?? null,
            'status' => 'active',
        ]);
        $child->dentition_type = $child->suggested_dentition; // por edad
        $child->save();

        // Tutela: la cuenta del padre gestiona al hijo.
        $child->guardianships()->create([
            'user_id' => $parent->user_id,
            'relationship' => $data['relationship'] ?? 'hijo/a',
            'can_manage' => true,
        ]);

        AuditLogger::log('dependent_added', $request->user(), 'Patient', $parent->id, ['child_id' => $child->id]);

        return response()->json([
            'success' => true,
            'data' => new PatientResource($child->load(['primaryDoctor', 'tenant'])),
        ], 201);
    }

    /** Desvincula un dependiente (elimina la tutela; el paciente niño permanece). */
    public function removeDependent(Request $request, string $patientId, string $childId): JsonResponse
    {
        $parent = $this->patient($request, $patientId);
        if ($parent->user_id) {
            \App\Models\Guardianship::where('user_id', $parent->user_id)->where('patient_id', $childId)->delete();
        }

        return response()->json(['success' => true, 'message' => 'Dependiente desvinculado.']);
    }

    private function patient(Request $request, string $id): Patient
    {
        $query = Patient::query();
        $this->scopeTenant($request, $query);

        return $query->findOrFail($id);
    }
}
