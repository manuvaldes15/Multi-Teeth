<?php

namespace App\Http\Controllers\Clinical;

use App\Http\Controllers\Controller;
use App\Http\Resources\PatientResource;
use App\Models\Patient;
use App\Support\AuditLogger;
use App\Support\Concerns\ScopesToTenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class PatientController extends Controller
{
    use ScopesToTenant;

    public function index(Request $request): JsonResponse
    {
        $query = Patient::with(['primaryDoctor', 'tenant']);
        $this->scopeTenant($request, $query);

        if ($request->filled('doctor_id')) {
            $query->where('primary_doctor_id', $request->query('doctor_id'));
        }
        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }
        if ($request->filled('search')) {
            $s = '%'.$request->query('search').'%';
            $query->where(fn ($q) => $q
                ->where('first_name', 'ilike', $s)
                ->orWhere('last_name', 'ilike', $s)
                ->orWhere('dui', 'ilike', $s)
                ->orWhere('phone', 'ilike', $s));
        }

        $patients = $query->orderBy('created_at', 'desc')->paginate((int) $request->query('per_page', 20));

        return response()->json([
            'success' => true,
            'data' => PatientResource::collection($patients)->response()->getData(true),
        ]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $patient = $this->findScoped($request, $id)
            ->load(['primaryDoctor', 'tenant', 'contacts', 'attachments', 'guardianships.user', 'userAccount']);

        return response()->json(['success' => true, 'data' => new PatientResource($patient)]);
    }

    public function store(Request $request): JsonResponse
    {
        $actor = $request->user();

        $data = $this->validatePayload($request);

        // Aislamiento: un no-admin crea siempre en su propia clínica.
        $data['tenant_id'] = $actor->is_system_admin
            ? ($data['tenant_id'] ?? $actor->tenant_id)
            : $actor->tenant_id;

        // Dentición sugerida por edad si no se especifica.
        if (empty($data['dentition_type'])) {
            $tmp = new Patient(['birthdate' => $data['birthdate'] ?? null]);
            $data['dentition_type'] = $tmp->suggested_dentition;
        }

        $patient = Patient::create($data);

        AuditLogger::log('patient_created', $actor, 'Patient', $patient->id, [
            'new' => $patient->only(['first_name', 'last_name', 'dui']),
        ]);

        return response()->json([
            'success' => true,
            'data' => new PatientResource($patient->load(['primaryDoctor', 'tenant'])),
        ], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $actor = $request->user();
        $patient = $this->findScoped($request, $id);

        $data = $this->validatePayload($request, $patient->id);
        // Solo el admin del sistema puede reasignar la clínica.
        if (! $actor->is_system_admin) {
            unset($data['tenant_id']);
        }

        $patient->fill($data)->save();

        AuditLogger::log('patient_updated', $actor, 'Patient', $patient->id);

        return response()->json([
            'success' => true,
            'data' => new PatientResource($patient->fresh()->load(['primaryDoctor', 'tenant'])),
        ]);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $actor = $request->user();
        $patient = $this->findScoped($request, $id);
        $patient->delete(); // soft delete

        AuditLogger::log('patient_deleted', $actor, 'Patient', $id);

        return response()->json(['success' => true, 'message' => 'Paciente eliminado.']);
    }

    public function uploadPhoto(Request $request, string $id): JsonResponse
    {
        $patient = $this->findScoped($request, $id);
        $request->validate([
            'photo' => ['required', 'image', 'max:5120'], // 5MB
        ]);

        // Borra la foto anterior si existía.
        if ($patient->photo_path) {
            Storage::disk('public')->delete($patient->photo_path);
        }

        $path = $request->file('photo')->store("patients/{$patient->id}/photo", 'public');
        $patient->update(['photo_path' => $path]);

        return response()->json([
            'success' => true,
            'data' => ['photo_url' => Storage::disk('public')->url($path)],
        ]);
    }

    // ---------- helpers ----------
    private function validatePayload(Request $request, ?string $ignoreId = null): array
    {
        foreach (['sex', 'dui', 'phone', 'email', 'address', 'dentition_type', 'primary_doctor_id'] as $f) {
            if ($request->input($f) === '') {
                $request->merge([$f => null]);
            }
        }

        return $request->validate([
            'first_name' => [$ignoreId ? 'sometimes' : 'required', 'string', 'max:100'],
            'last_name' => [$ignoreId ? 'sometimes' : 'required', 'string', 'max:100'],
            'dui' => ['nullable', 'string', 'max:20'],
            'birthdate' => ['nullable', 'date', 'before_or_equal:today'],
            'sex' => ['nullable', Rule::in(['M', 'F', 'O'])],
            'phone' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:150'],
            'address' => ['nullable', 'string', 'max:255'],
            'dentition_type' => ['nullable', Rule::in(['permanent', 'deciduous', 'mixed'])],
            'medical_notes' => ['nullable', 'string', 'max:2000'],
            'status' => ['nullable', Rule::in(['active', 'inactive'])],
            'primary_doctor_id' => ['nullable', 'uuid', 'exists:users,id'],
            'tenant_id' => ['nullable', 'uuid', 'exists:tenants,id'],
        ]);
    }

    private function findScoped(Request $request, string $id): Patient
    {
        $query = Patient::query();
        $this->scopeTenant($request, $query);

        return $query->findOrFail($id);
    }
}
