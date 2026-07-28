<?php

namespace App\Http\Controllers\Clinical;

use App\Http\Controllers\Controller;
use App\Models\ConditionState;
use App\Models\DentalCondition;
use App\Models\Patient;
use App\Models\ToothSurface;
use App\Support\Concerns\ScopesToTenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OdontogramController extends Controller
{
    use ScopesToTenant;

    /** Catálogos para la paleta del odontograma (condiciones con color, superficies, estados). */
    public function catalogs(Request $request): JsonResponse
    {
        $actor = $request->user();
        $conditions = DentalCondition::query()
            ->where(fn ($q) => $q->whereNull('tenant_id')->orWhere('tenant_id', $actor->tenant_id))
            ->orderBy('sort')->get(['id', 'name', 'code', 'color', 'applies_to', 'has_state']);

        return response()->json([
            'success' => true,
            'data' => [
                'conditions' => $conditions,
                'surfaces' => ToothSurface::orderBy('sort')->get(['id', 'code', 'name']),
                'states' => ConditionState::orderBy('sort')->get(['id', 'code', 'name', 'color']),
            ],
        ]);
    }

    /** Odontograma de un paciente: dentición + condiciones agrupadas por diente. */
    public function show(Request $request, string $patientId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);

        $conditions = $patient->toothConditions()
            ->whereNull('resolved_at')
            ->with(['condition:id,name,code,color,applies_to', 'surface:id,code,name', 'state:id,code,name,color'])
            ->get();

        $teeth = [];
        foreach ($conditions as $tc) {
            $teeth[$tc->tooth_number][] = [
                'id' => $tc->id,
                'condition' => $tc->condition,
                'surface' => $tc->surface,
                'state' => $tc->state,
                'notes' => $tc->notes,
                'created_at' => $tc->created_at,
            ];
        }

        return response()->json([
            'success' => true,
            'data' => [
                'patient' => [
                    'id' => $patient->id,
                    'full_name' => $patient->full_name,
                    'age' => $patient->age,
                    'dentition_type' => $patient->dentition_type,
                ],
                'teeth' => $teeth,
            ],
        ]);
    }

    private function patient(Request $request, string $id): Patient
    {
        $query = Patient::query();
        $this->scopeTenant($request, $query);

        return $query->findOrFail($id);
    }
}
