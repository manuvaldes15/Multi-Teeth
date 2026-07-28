<?php

namespace App\Http\Controllers\Clinical;

use App\Http\Controllers\Controller;
use App\Models\Disease;
use App\Models\Patient;
use App\Support\Concerns\ScopesToTenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class DiseaseController extends Controller
{
    use ScopesToTenant;

    /** Catálogo de enfermedades (globales + de la clínica). */
    public function index(Request $request): JsonResponse
    {
        $actor = $request->user();
        $diseases = Disease::query()
            ->where(fn ($q) => $q->whereNull('tenant_id')->orWhere('tenant_id', $actor->tenant_id))
            ->orderBy('name')->get();

        return response()->json(['success' => true, 'data' => $diseases]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
        ]);

        $disease = Disease::create([
            'tenant_id' => $request->user()->tenant_id,
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'is_system' => false,
        ]);

        return response()->json(['success' => true, 'data' => $disease], 201);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $disease = Disease::findOrFail($id);
        if ($disease->is_system) {
            throw ValidationException::withMessages(['disease' => ['Las enfermedades del sistema no se pueden eliminar.']]);
        }
        $disease->delete();

        return response()->json(['success' => true, 'message' => 'Enfermedad eliminada.']);
    }

    // ---------- Cuadro médico del paciente ----------
    public function patientDiseases(Request $request, string $patientId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);

        return response()->json([
            'success' => true,
            'data' => $patient->diseases()->with('disease:id,name,description')->get(),
        ]);
    }

    public function attach(Request $request, string $patientId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);
        $data = $request->validate([
            'disease_id' => ['required', 'uuid', 'exists:diseases,id'],
            'notes' => ['nullable', 'string', 'max:500'],
            'diagnosed_at' => ['nullable', 'date'],
        ]);

        $pd = $patient->diseases()->updateOrCreate(
            ['disease_id' => $data['disease_id']],
            ['notes' => $data['notes'] ?? null, 'diagnosed_at' => $data['diagnosed_at'] ?? null],
        );
        $pd->load('disease:id,name,description');

        return response()->json(['success' => true, 'data' => $pd], 201);
    }

    public function detach(Request $request, string $patientId, string $patientDiseaseId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);
        $patient->diseases()->findOrFail($patientDiseaseId)->delete();

        return response()->json(['success' => true, 'message' => 'Enfermedad removida del cuadro médico.']);
    }

    private function patient(Request $request, string $id): Patient
    {
        $query = Patient::query();
        $this->scopeTenant($request, $query);

        return $query->findOrFail($id);
    }
}
