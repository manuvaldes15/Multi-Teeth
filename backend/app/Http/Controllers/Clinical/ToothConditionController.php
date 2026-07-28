<?php

namespace App\Http\Controllers\Clinical;

use App\Http\Controllers\Controller;
use App\Models\Patient;
use App\Support\AuditLogger;
use App\Support\Concerns\ScopesToTenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ToothConditionController extends Controller
{
    use ScopesToTenant;

    public function store(Request $request, string $patientId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);

        $data = $request->validate([
            'tooth_number' => ['required', 'integer', 'min:11', 'max:85'],
            'condition_id' => ['required', 'uuid', 'exists:dental_conditions,id'],
            'surface_id' => ['nullable', 'uuid', 'exists:tooth_surfaces,id'],
            'state_id' => ['nullable', 'uuid', 'exists:condition_states,id'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $tc = $patient->toothConditions()->create(array_merge($data, [
            'created_by' => $request->user()->id,
        ]));

        AuditLogger::log('tooth_condition_added', $request->user(), 'Patient', $patient->id, [
            'tooth' => $data['tooth_number'], 'condition_id' => $data['condition_id'],
        ]);

        $tc->load(['condition:id,name,code,color,applies_to', 'surface:id,code,name', 'state:id,code,name,color']);

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $tc->id,
                'tooth_number' => $tc->tooth_number,
                'condition' => $tc->condition,
                'surface' => $tc->surface,
                'state' => $tc->state,
                'notes' => $tc->notes,
            ],
        ], 201);
    }

    public function destroy(Request $request, string $patientId, string $toothConditionId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);
        $patient->toothConditions()->findOrFail($toothConditionId)->delete();

        return response()->json(['success' => true, 'message' => 'Condición eliminada.']);
    }

    private function patient(Request $request, string $id): Patient
    {
        $query = Patient::query();
        $this->scopeTenant($request, $query);

        return $query->findOrFail($id);
    }
}
