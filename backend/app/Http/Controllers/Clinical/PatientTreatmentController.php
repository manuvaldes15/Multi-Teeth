<?php

namespace App\Http\Controllers\Clinical;

use App\Http\Controllers\Controller;
use App\Models\Patient;
use App\Models\Treatment;
use App\Support\AuditLogger;
use App\Support\Concerns\ScopesToTenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PatientTreatmentController extends Controller
{
    use ScopesToTenant;

    public function index(Request $request, string $patientId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);

        $treatments = $patient->treatments()->with(['surface:id,code,name', 'doctor:id,first_name,last_name'])->get()
            ->map(fn ($t) => [
                'id' => $t->id,
                'name' => $t->name,
                'tooth_number' => $t->tooth_number,
                'surface' => $t->surface,
                'price' => $t->price,
                'status' => $t->status,
                'performed_at' => $t->performed_at?->toDateString(),
                'notes' => $t->notes,
                'doctor' => $t->doctor ? $t->doctor->fullName() : null,
                'created_at' => $t->created_at,
            ]);

        return response()->json(['success' => true, 'data' => $treatments]);
    }

    public function store(Request $request, string $patientId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);

        $data = $request->validate([
            'treatment_id' => ['nullable', 'uuid', 'exists:treatments,id'],
            'name' => ['required_without:treatment_id', 'nullable', 'string', 'max:150'],
            'tooth_number' => ['nullable', 'integer', 'min:11', 'max:85'],
            'surface_id' => ['nullable', 'uuid', 'exists:tooth_surfaces,id'],
            'price' => ['nullable', 'numeric', 'min:0'],
            'status' => ['nullable', Rule::in(['planned', 'in_progress', 'done', 'cancelled'])],
            'notes' => ['nullable', 'string', 'max:500'],
            'performed_at' => ['nullable', 'date'],
        ]);

        // Toma nombre/precio del catálogo si se eligió un tratamiento.
        $name = $data['name'] ?? null;
        $price = $data['price'] ?? null;
        if (! empty($data['treatment_id'])) {
            $t = Treatment::find($data['treatment_id']);
            $name = $name ?: $t?->name;
            $price = $price ?? $t?->default_price;
        }

        $pt = $patient->treatments()->create([
            'treatment_id' => $data['treatment_id'] ?? null,
            'doctor_id' => $patient->primary_doctor_id,
            'name' => $name,
            'tooth_number' => $data['tooth_number'] ?? null,
            'surface_id' => $data['surface_id'] ?? null,
            'price' => $price ?? 0,
            'status' => $data['status'] ?? 'planned',
            'notes' => $data['notes'] ?? null,
            'performed_at' => $data['performed_at'] ?? null,
            'created_by' => $request->user()->id,
        ]);

        AuditLogger::log('treatment_assigned', $request->user(), 'Patient', $patient->id, ['tooth' => $pt->tooth_number, 'name' => $pt->name]);

        return response()->json(['success' => true, 'data' => $pt->load('surface:id,code,name')], 201);
    }

    public function update(Request $request, string $patientId, string $treatmentId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);
        $pt = $patient->treatments()->findOrFail($treatmentId);

        $data = $request->validate([
            'status' => ['sometimes', Rule::in(['planned', 'in_progress', 'done', 'cancelled'])],
            'price' => ['sometimes', 'numeric', 'min:0'],
            'performed_at' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        // Al marcar como hecho, fija la fecha si no viene.
        if (($data['status'] ?? null) === 'done' && empty($data['performed_at']) && ! $pt->performed_at) {
            $data['performed_at'] = now()->toDateString();
        }

        $pt->update($data);

        return response()->json(['success' => true, 'data' => $pt->fresh('surface')]);
    }

    public function destroy(Request $request, string $patientId, string $treatmentId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);
        $patient->treatments()->findOrFail($treatmentId)->delete();

        return response()->json(['success' => true, 'message' => 'Tratamiento eliminado.']);
    }

    private function patient(Request $request, string $id): Patient
    {
        $query = Patient::query();
        $this->scopeTenant($request, $query);

        return $query->findOrFail($id);
    }
}
