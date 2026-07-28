<?php

namespace App\Http\Controllers\Clinical;

use App\Http\Controllers\Controller;
use App\Models\Budget;
use App\Models\Patient;
use App\Support\Concerns\ScopesToTenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class BudgetController extends Controller
{
    use ScopesToTenant;

    public function index(Request $request, string $patientId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);

        $budgets = $patient->budgets()->withCount('items')->get()
            ->map(fn ($b) => [
                'id' => $b->id, 'title' => $b->title, 'status' => $b->status,
                'total' => $b->total, 'items_count' => $b->items_count, 'created_at' => $b->created_at,
            ]);

        return response()->json(['success' => true, 'data' => $budgets]);
    }

    public function show(Request $request, string $patientId, string $budgetId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);
        $budget = $patient->budgets()->with('items')->findOrFail($budgetId);

        return response()->json(['success' => true, 'data' => $this->present($budget)]);
    }

    public function store(Request $request, string $patientId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);

        $data = $request->validate([
            'title' => ['nullable', 'string', 'max:150'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['array'],
            'items.*.description' => ['required', 'string', 'max:200'],
            'items.*.treatment_id' => ['nullable', 'uuid', 'exists:treatments,id'],
            'items.*.tooth_number' => ['nullable', 'integer'],
            'items.*.quantity' => ['nullable', 'integer', 'min:1'],
            'items.*.unit_price' => ['required', 'numeric', 'min:0'],
        ]);

        $budget = $patient->budgets()->create([
            'tenant_id' => $patient->tenant_id,
            'doctor_id' => $patient->primary_doctor_id,
            'title' => $data['title'] ?? 'Presupuesto',
            'notes' => $data['notes'] ?? null,
            'status' => 'draft',
            'created_by' => $request->user()->id,
        ]);

        foreach ($data['items'] ?? [] as $item) {
            $qty = $item['quantity'] ?? 1;
            $budget->items()->create([
                'description' => $item['description'],
                'treatment_id' => $item['treatment_id'] ?? null,
                'tooth_number' => $item['tooth_number'] ?? null,
                'quantity' => $qty,
                'unit_price' => $item['unit_price'],
                'subtotal' => round($qty * $item['unit_price'], 2),
            ]);
        }
        $budget->recalcTotal();

        return response()->json(['success' => true, 'data' => $this->present($budget->load('items'))], 201);
    }

    public function update(Request $request, string $patientId, string $budgetId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);
        $budget = $patient->budgets()->findOrFail($budgetId);

        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:150'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'status' => ['sometimes', Rule::in(['draft', 'approved', 'rejected', 'completed'])],
        ]);
        $budget->update($data);

        return response()->json(['success' => true, 'data' => $this->present($budget->load('items'))]);
    }

    public function addItem(Request $request, string $patientId, string $budgetId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);
        $budget = $patient->budgets()->findOrFail($budgetId);

        $item = $request->validate([
            'description' => ['required', 'string', 'max:200'],
            'treatment_id' => ['nullable', 'uuid', 'exists:treatments,id'],
            'tooth_number' => ['nullable', 'integer'],
            'quantity' => ['nullable', 'integer', 'min:1'],
            'unit_price' => ['required', 'numeric', 'min:0'],
        ]);
        $qty = $item['quantity'] ?? 1;
        $budget->items()->create(array_merge($item, [
            'quantity' => $qty,
            'subtotal' => round($qty * $item['unit_price'], 2),
        ]));
        $budget->recalcTotal();

        return response()->json(['success' => true, 'data' => $this->present($budget->load('items'))], 201);
    }

    public function removeItem(Request $request, string $patientId, string $budgetId, string $itemId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);
        $budget = $patient->budgets()->findOrFail($budgetId);
        $budget->items()->findOrFail($itemId)->delete();
        $budget->recalcTotal();

        return response()->json(['success' => true, 'data' => $this->present($budget->load('items'))]);
    }

    public function destroy(Request $request, string $patientId, string $budgetId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);
        $patient->budgets()->findOrFail($budgetId)->delete();

        return response()->json(['success' => true, 'message' => 'Presupuesto eliminado.']);
    }

    private function present(Budget $b): array
    {
        return [
            'id' => $b->id,
            'title' => $b->title,
            'status' => $b->status,
            'total' => $b->total,
            'notes' => $b->notes,
            'created_at' => $b->created_at,
            'items' => $b->items->map(fn ($i) => [
                'id' => $i->id,
                'description' => $i->description,
                'tooth_number' => $i->tooth_number,
                'quantity' => $i->quantity,
                'unit_price' => $i->unit_price,
                'subtotal' => $i->subtotal,
            ]),
        ];
    }

    private function patient(Request $request, string $id): Patient
    {
        $query = Patient::query();
        $this->scopeTenant($request, $query);

        return $query->findOrFail($id);
    }
}
