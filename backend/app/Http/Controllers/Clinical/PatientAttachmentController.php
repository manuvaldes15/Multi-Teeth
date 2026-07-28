<?php

namespace App\Http\Controllers\Clinical;

use App\Http\Controllers\Controller;
use App\Http\Resources\PatientAttachmentResource;
use App\Models\Patient;
use App\Support\Concerns\ScopesToTenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class PatientAttachmentController extends Controller
{
    use ScopesToTenant;

    public function index(Request $request, string $patientId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);

        return response()->json([
            'success' => true,
            'data' => PatientAttachmentResource::collection($patient->attachments),
        ]);
    }

    public function store(Request $request, string $patientId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);

        $data = $request->validate([
            'file' => ['required', 'file', 'max:10240', 'mimes:jpg,jpeg,png,webp,pdf'], // 10MB
            'type' => ['required', Rule::in(['radiografia', 'foto_progreso', 'documento', 'otro'])],
            'title' => ['nullable', 'string', 'max:150'],
            'tooth_number' => ['nullable', 'integer'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $file = $request->file('file');
        $path = $file->store("patients/{$patient->id}/attachments", 'public');

        $attachment = $patient->attachments()->create([
            'uploaded_by' => $request->user()->id,
            'type' => $data['type'],
            'title' => $data['title'] ?? $file->getClientOriginalName(),
            'file_path' => $path,
            'mime' => $file->getClientMimeType(),
            'size' => $file->getSize(),
            'tooth_number' => $data['tooth_number'] ?? null,
            'notes' => $data['notes'] ?? null,
        ]);

        return response()->json(['success' => true, 'data' => new PatientAttachmentResource($attachment)], 201);
    }

    public function destroy(Request $request, string $patientId, string $attachmentId): JsonResponse
    {
        $patient = $this->patient($request, $patientId);
        $attachment = $patient->attachments()->findOrFail($attachmentId);

        Storage::disk('public')->delete($attachment->file_path);
        $attachment->delete();

        return response()->json(['success' => true, 'message' => 'Anexo eliminado.']);
    }

    private function patient(Request $request, string $id): Patient
    {
        $query = Patient::query();
        $this->scopeTenant($request, $query);

        return $query->findOrFail($id);
    }
}
