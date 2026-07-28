<?php

namespace App\Http\Controllers\Clinical;

use App\Http\Controllers\Controller;
use App\Models\Patient;
use App\Models\User;
use App\Support\AuditLogger;
use App\Support\Concerns\ScopesToTenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class GuardianshipController extends Controller
{
    use ScopesToTenant;

    /**
     * Vincula una cuenta de usuario (responsable) a un paciente para el portal.
     * El usuario debe pertenecer a la misma clínica.
     */
    public function store(Request $request, string $patientId): JsonResponse
    {
        $actor = $request->user();
        $patient = $this->patient($request, $patientId);

        $data = $request->validate([
            'user_id' => ['required', 'uuid', 'exists:users,id'],
            'relationship' => ['nullable', 'string', 'max:60'],
            'can_manage' => ['boolean'],
        ]);

        $user = User::findOrFail($data['user_id']);
        if (! $actor->is_system_admin && $user->tenant_id !== $patient->tenant_id) {
            throw ValidationException::withMessages(['user_id' => ['El usuario debe pertenecer a la misma clínica.']]);
        }

        $guardianship = $patient->guardianships()->updateOrCreate(
            ['user_id' => $user->id],
            ['relationship' => $data['relationship'] ?? null, 'can_manage' => $data['can_manage'] ?? true],
        );

        AuditLogger::log('guardianship_added', $actor, 'Patient', $patient->id, ['user_id' => $user->id]);

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $guardianship->id,
                'user_id' => $user->id,
                'user' => ['id' => $user->id, 'full_name' => $user->fullName(), 'email' => $user->email],
                'relationship' => $guardianship->relationship,
                'can_manage' => $guardianship->can_manage,
            ],
        ], 201);
    }

    public function destroy(Request $request, string $patientId, string $guardianshipId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);
        $patient->guardianships()->findOrFail($guardianshipId)->delete();

        return response()->json(['success' => true, 'message' => 'Acceso revocado.']);
    }

    private function patient(Request $request, string $id): Patient
    {
        $query = Patient::query();
        $this->scopeTenant($request, $query);

        return $query->findOrFail($id);
    }
}
