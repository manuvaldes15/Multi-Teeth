<?php

namespace App\Http\Controllers\Clinical;

use App\Http\Controllers\Controller;
use App\Models\ConditionState;
use App\Models\DentalCondition;
use App\Models\Patient;
use App\Models\ToothSurface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/**
 * Portal del paciente/responsable: acceso de solo lectura a los pacientes propios
 * o dependientes (tutela). Crear citas se hace por /clinic/appointments.
 */
class PortalController extends Controller
{
    /** IDs de pacientes que el usuario puede ver: su propia ficha + dependientes. */
    private function allowedIds(Request $request): array
    {
        $user = $request->user();
        $own = Patient::where('user_id', $user->id)->pluck('id');
        $wards = $user->guardianships()->pluck('patient_id');

        return $own->merge($wards)->unique()->values()->all();
    }

    private function authorize(Request $request, string $patientId): Patient
    {
        if (! in_array($patientId, $this->allowedIds($request), true)) {
            throw new AccessDeniedHttpException('No tienes acceso a este paciente.');
        }

        return Patient::with('primaryDoctor')->findOrFail($patientId);
    }

    public function patients(Request $request): JsonResponse
    {
        $patients = Patient::with('primaryDoctor')->whereIn('id', $this->allowedIds($request))->get()
            ->map(fn ($p) => [
                'id' => $p->id,
                'full_name' => $p->full_name,
                'age' => $p->age,
                'photo_url' => $p->photo_path ? Storage::disk('public')->url($p->photo_path) : null,
                'dentition_type' => $p->dentition_type,
                'doctor' => $p->primaryDoctor?->fullName(),
                'is_self' => $p->user_id === $request->user()->id,
            ]);

        return response()->json(['success' => true, 'data' => $patients]);
    }

    public function odontogramCatalogs(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        return response()->json([
            'success' => true,
            'data' => [
                'conditions' => DentalCondition::where(fn ($q) => $q->whereNull('tenant_id')->orWhere('tenant_id', $tenantId))
                    ->orderBy('sort')->get(['id', 'name', 'code', 'color', 'applies_to', 'has_state']),
                'surfaces' => ToothSurface::orderBy('sort')->get(['id', 'code', 'name']),
                'states' => ConditionState::orderBy('sort')->get(['id', 'code', 'name', 'color']),
            ],
        ]);
    }

    public function odontogram(Request $request, string $patientId): JsonResponse
    {
        $patient = $this->authorize($request, $patientId);

        $conditions = $patient->toothConditions()->whereNull('resolved_at')
            ->with(['condition:id,name,code,color,applies_to', 'surface:id,code,name', 'state:id,code,name,color'])->get();

        $teeth = [];
        foreach ($conditions as $tc) {
            $teeth[$tc->tooth_number][] = [
                'id' => $tc->id, 'condition' => $tc->condition, 'surface' => $tc->surface,
                'state' => $tc->state, 'notes' => $tc->notes,
            ];
        }

        return response()->json([
            'success' => true,
            'data' => [
                'patient' => ['id' => $patient->id, 'full_name' => $patient->full_name, 'dentition_type' => $patient->dentition_type],
                'teeth' => $teeth,
            ],
        ]);
    }

    public function treatments(Request $request, string $patientId): JsonResponse
    {
        $patient = $this->authorize($request, $patientId);

        $data = $patient->treatments()->get()->map(fn ($t) => [
            'id' => $t->id, 'name' => $t->name, 'tooth_number' => $t->tooth_number,
            'price' => $t->price, 'status' => $t->status, 'performed_at' => $t->performed_at?->toDateString(),
        ]);

        return response()->json(['success' => true, 'data' => $data]);
    }

    public function budgets(Request $request, string $patientId): JsonResponse
    {
        $patient = $this->authorize($request, $patientId);

        $data = $patient->budgets()->with('items')->get()->map(fn ($b) => [
            'id' => $b->id, 'title' => $b->title, 'status' => $b->status, 'total' => $b->total,
            'created_at' => $b->created_at,
            'items' => $b->items->map(fn ($i) => [
                'id' => $i->id, 'description' => $i->description, 'tooth_number' => $i->tooth_number,
                'quantity' => $i->quantity, 'unit_price' => $i->unit_price, 'subtotal' => $i->subtotal,
            ]),
        ]);

        return response()->json(['success' => true, 'data' => $data]);
    }

    public function appointments(Request $request, string $patientId): JsonResponse
    {
        $patient = $this->authorize($request, $patientId);

        $data = $patient->appointments()->with('doctor:id,first_name,last_name')
            ->where('starts_at', '>=', now()->subMonths(6))->orderBy('starts_at', 'desc')->get()
            ->map(fn ($a) => [
                'id' => $a->id, 'starts_at' => $a->starts_at->toIso8601String(), 'ends_at' => $a->ends_at->toIso8601String(),
                'reason' => $a->reason, 'status' => $a->status, 'doctor' => $a->doctor?->fullName(),
            ]);

        return response()->json(['success' => true, 'data' => $data]);
    }
}
