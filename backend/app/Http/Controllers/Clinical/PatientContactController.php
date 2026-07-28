<?php

namespace App\Http\Controllers\Clinical;

use App\Http\Controllers\Controller;
use App\Http\Resources\PatientContactResource;
use App\Models\Patient;
use App\Models\PatientContact;
use App\Support\Concerns\ScopesToTenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PatientContactController extends Controller
{
    use ScopesToTenant;

    public function store(Request $request, string $patientId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);
        $data = $this->rules($request);

        $contact = $patient->contacts()->create($data);

        return response()->json(['success' => true, 'data' => new PatientContactResource($contact)], 201);
    }

    public function update(Request $request, string $patientId, string $contactId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);
        $contact = $patient->contacts()->findOrFail($contactId);
        $contact->update($this->rules($request));

        return response()->json(['success' => true, 'data' => new PatientContactResource($contact)]);
    }

    public function destroy(Request $request, string $patientId, string $contactId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);
        $patient->contacts()->findOrFail($contactId)->delete();

        return response()->json(['success' => true, 'message' => 'Contacto eliminado.']);
    }

    private function rules(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'relationship' => ['nullable', 'string', 'max:60'],
            'phone' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:150'],
            'is_emergency' => ['boolean'],
        ]);
    }

    private function patient(Request $request, string $id): Patient
    {
        $query = Patient::query();
        $this->scopeTenant($request, $query);

        return $query->findOrFail($id);
    }
}
