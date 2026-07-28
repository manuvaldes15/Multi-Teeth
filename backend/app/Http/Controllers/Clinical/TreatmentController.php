<?php

namespace App\Http\Controllers\Clinical;

use App\Http\Controllers\Controller;
use App\Models\Treatment;
use App\Support\Concerns\ScopesToTenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class TreatmentController extends Controller
{
    use ScopesToTenant;

    public function index(Request $request): JsonResponse
    {
        $query = Treatment::query();
        $this->scopeTenant($request, $query);
        if ($request->boolean('active_only', false)) {
            $query->where('is_active', true);
        }

        return response()->json(['success' => true, 'data' => $query->orderBy('name')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:500'],
            'type' => ['required', Rule::in(['general', 'specific'])],
            'default_price' => ['required', 'numeric', 'min:0'],
            'duration_minutes' => ['nullable', 'integer', 'min:5', 'max:600'],
        ]);

        $treatment = Treatment::create(array_merge($data, [
            'tenant_id' => $request->user()->tenant_id,
            'duration_minutes' => $data['duration_minutes'] ?? 30,
            'is_active' => true,
        ]));

        return response()->json(['success' => true, 'data' => $treatment], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $treatment = $this->findScoped($request, $id);
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:500'],
            'type' => ['sometimes', Rule::in(['general', 'specific'])],
            'default_price' => ['sometimes', 'numeric', 'min:0'],
            'duration_minutes' => ['sometimes', 'integer', 'min:5', 'max:600'],
            'is_active' => ['boolean'],
        ]);
        $treatment->update($data);

        return response()->json(['success' => true, 'data' => $treatment]);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $this->findScoped($request, $id)->delete();

        return response()->json(['success' => true, 'message' => 'Tratamiento eliminado.']);
    }

    private function findScoped(Request $request, string $id): Treatment
    {
        $query = Treatment::query();
        $this->scopeTenant($request, $query);

        return $query->findOrFail($id);
    }
}
