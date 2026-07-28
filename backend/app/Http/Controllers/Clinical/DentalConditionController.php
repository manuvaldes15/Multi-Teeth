<?php

namespace App\Http\Controllers\Clinical;

use App\Http\Controllers\Controller;
use App\Models\DentalCondition;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class DentalConditionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $actor = $request->user();
        $conditions = DentalCondition::query()
            ->where(fn ($q) => $q->whereNull('tenant_id')->orWhere('tenant_id', $actor->tenant_id))
            ->orderBy('sort')->get();

        return response()->json(['success' => true, 'data' => $conditions]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'color' => ['required', 'string', 'max:9'],
            'applies_to' => ['required', Rule::in(['tooth', 'surface', 'both'])],
            'has_state' => ['boolean'],
        ]);

        $condition = DentalCondition::create([
            'tenant_id' => $request->user()->tenant_id,
            'name' => $data['name'],
            'code' => Str::slug($data['name'], '_'),
            'color' => $data['color'],
            'applies_to' => $data['applies_to'],
            'has_state' => $data['has_state'] ?? false,
            'is_system' => false,
            'sort' => 99,
        ]);

        return response()->json(['success' => true, 'data' => $condition], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $condition = $this->findEditable($request, $id);

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:100'],
            'color' => ['sometimes', 'string', 'max:9'],
            'applies_to' => ['sometimes', Rule::in(['tooth', 'surface', 'both'])],
            'has_state' => ['boolean'],
        ]);
        $condition->update($data);

        return response()->json(['success' => true, 'data' => $condition]);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $condition = $this->findEditable($request, $id);
        $condition->delete();

        return response()->json(['success' => true, 'message' => 'Condición eliminada.']);
    }

    private function findEditable(Request $request, string $id): DentalCondition
    {
        $condition = DentalCondition::findOrFail($id);
        if ($condition->is_system) {
            throw ValidationException::withMessages(['condition' => ['Las condiciones del sistema no se pueden modificar.']]);
        }
        if (! $request->user()->is_system_admin && $condition->tenant_id !== $request->user()->tenant_id) {
            throw ValidationException::withMessages(['condition' => ['No pertenece a tu clínica.']]);
        }

        return $condition;
    }
}
