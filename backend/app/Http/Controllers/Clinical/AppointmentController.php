<?php

namespace App\Http\Controllers\Clinical;

use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\CalendarConnection;
use App\Models\Patient;
use App\Models\Treatment;
use App\Support\AuditLogger;
use Carbon\Carbon;
use App\Support\Concerns\ScopesToTenant;
use App\Support\GoogleCalendarService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AppointmentController extends Controller
{
    use ScopesToTenant;

    public function __construct(private GoogleCalendarService $calendar) {}

    public function index(Request $request): JsonResponse
    {
        $query = Appointment::with(['patient:id,first_name,last_name', 'doctor:id,first_name,last_name']);
        $this->scopeTenant($request, $query);

        // Un doctor ve por defecto solo sus citas; dueño/admin ven todas las de la clínica.
        $actor = $request->user();
        if ($actor->hasRole('doctor') && ! $actor->is_system_admin) {
            $query->where('doctor_id', $actor->id);
        }
        if ($request->filled('doctor_id')) {
            $query->where('doctor_id', $request->query('doctor_id'));
        }
        if ($request->filled('patient_id')) {
            $query->where('patient_id', $request->query('patient_id'));
        }
        if ($request->filled('from')) {
            $query->where('starts_at', '>=', $request->query('from'));
        }
        if ($request->filled('to')) {
            $query->where('starts_at', '<=', $request->query('to'));
        }
        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        $appts = $query->orderBy('starts_at')->limit(200)->get();

        return response()->json(['success' => true, 'data' => $appts->map(fn ($a) => $this->present($a))]);
    }

    /** Resumen para el dashboard: citas de hoy y próximas del actor. */
    public function dashboard(Request $request): JsonResponse
    {
        $actor = $request->user();
        $query = Appointment::with(['patient:id,first_name,last_name', 'doctor:id,first_name,last_name']);
        $this->scopeTenant($request, $query);
        if ($actor->hasRole('doctor') && ! $actor->is_system_admin) {
            $query->where('doctor_id', $actor->id);
        }

        $today = (clone $query)->whereBetween('starts_at', [now()->startOfDay(), now()->endOfDay()])
            ->where('status', '!=', 'cancelled')->orderBy('starts_at')->get();
        $upcoming = (clone $query)->where('starts_at', '>', now()->endOfDay())
            ->where('status', '!=', 'cancelled')->orderBy('starts_at')->limit(10)->get();

        return response()->json([
            'success' => true,
            'data' => [
                'today' => $today->map(fn ($a) => $this->present($a)),
                'upcoming' => $upcoming->map(fn ($a) => $this->present($a)),
                'today_count' => $today->count(),
            ],
        ]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $appt = $this->findScoped($request, $id)->load(['patient', 'doctor', 'treatments.treatment']);

        return response()->json(['success' => true, 'data' => $this->present($appt)]);
    }

    public function store(Request $request): JsonResponse
    {
        $actor = $request->user();

        $data = $request->validate([
            'patient_id' => ['required', 'uuid', 'exists:patients,id'],
            'doctor_id' => ['nullable', 'uuid', 'exists:users,id'],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['nullable', 'date', 'after:starts_at'],
            'reason' => ['nullable', 'string', 'max:200'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'treatments' => ['array'],
            'treatments.*.treatment_id' => ['required', 'uuid', 'exists:treatments,id'],
            'treatments.*.tooth_number' => ['nullable', 'integer'],
            'treatments.*.price' => ['nullable', 'numeric', 'min:0'],
        ]);

        $patient = $this->resolvePatient($request, $data['patient_id']);

        $start = Carbon::parse($data['starts_at']);
        $end = ! empty($data['ends_at']) ? Carbon::parse($data['ends_at']) : $start->copy()->addMinutes(30);

        $appt = Appointment::create([
            'tenant_id' => $patient->tenant_id,
            'patient_id' => $patient->id,
            'doctor_id' => $data['doctor_id'] ?? $patient->primary_doctor_id,
            'created_by' => $actor->id,
            'starts_at' => $start,
            'ends_at' => $end,
            'reason' => $data['reason'] ?? null,
            'notes' => $data['notes'] ?? null,
            'status' => 'scheduled',
        ]);

        if (! empty($data['treatments'])) {
            $this->attachTreatments($appt, $patient, $data['treatments'], $actor);
            $appt->refresh();
        }

        $this->syncToCalendar($appt);
        AuditLogger::log('appointment_created', $actor, 'Appointment', $appt->id);

        return response()->json([
            'success' => true,
            'data' => $this->present($appt->fresh(['patient', 'doctor', 'treatments.treatment'])),
        ], 201);
    }

    /** Agrega un tratamiento a la cita (recalcula costo y hora de fin). */
    public function addTreatment(Request $request, string $id): JsonResponse
    {
        $appt = $this->findScoped($request, $id)->load('patient');

        $data = $request->validate([
            'treatment_id' => ['required', 'uuid', 'exists:treatments,id'],
            'tooth_number' => ['nullable', 'integer'],
            'price' => ['nullable', 'numeric', 'min:0'],
        ]);

        $this->attachTreatments($appt, $appt->patient, [$data], $request->user());
        $appt->refresh();
        $this->syncToCalendar($appt);

        return response()->json(['success' => true, 'data' => $this->present($appt->fresh(['patient', 'doctor', 'treatments.treatment']))]);
    }

    public function removeTreatment(Request $request, string $id, string $ptId): JsonResponse
    {
        $appt = $this->findScoped($request, $id);
        $appt->treatments()->where('id', $ptId)->delete();
        $appt->recalcFromTreatments();
        $this->syncToCalendar($appt);

        return response()->json(['success' => true, 'data' => $this->present($appt->fresh(['patient', 'doctor', 'treatments.treatment']))]);
    }

    private function attachTreatments(Appointment $appt, Patient $patient, array $items, $actor): void
    {
        foreach ($items as $item) {
            $t = Treatment::find($item['treatment_id']);
            $patient->treatments()->create([
                'treatment_id' => $t?->id,
                'appointment_id' => $appt->id,
                'doctor_id' => $appt->doctor_id,
                'name' => $t?->name ?? 'Tratamiento',
                'tooth_number' => $item['tooth_number'] ?? null,
                'price' => $item['price'] ?? ($t?->default_price ?? 0),
                'status' => 'planned',
                'created_by' => $actor->id,
            ]);
        }
        $appt->recalcFromTreatments();
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $appt = $this->findScoped($request, $id);

        $data = $request->validate([
            'doctor_id' => ['nullable', 'uuid', 'exists:users,id'],
            'starts_at' => ['sometimes', 'date'],
            'ends_at' => ['sometimes', 'date'],
            'reason' => ['nullable', 'string', 'max:200'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'status' => ['sometimes', Rule::in(['scheduled', 'confirmed', 'completed', 'cancelled'])],
        ]);

        $appt->fill($data)->save();

        if (($data['status'] ?? null) === 'cancelled') {
            $this->removeFromCalendar($appt);
        } else {
            $this->syncToCalendar($appt);
        }

        return response()->json(['success' => true, 'data' => $this->present($appt->fresh(['patient', 'doctor']))]);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $appt = $this->findScoped($request, $id);
        $this->removeFromCalendar($appt);
        $appt->delete();

        return response()->json(['success' => true, 'message' => 'Cita eliminada.']);
    }

    // ---------- Google Calendar ----------
    private function syncToCalendar(Appointment $appt): void
    {
        if (! $this->calendar->isConfigured() || ! $appt->doctor_id) {
            return;
        }
        $conn = CalendarConnection::where('user_id', $appt->doctor_id)->first();
        if (! $conn) {
            return;
        }
        try {
            $eventId = $this->calendar->upsertEvent($conn, $appt);
            if ($eventId) {
                $appt->forceFill(['google_event_id' => $eventId, 'google_calendar_id' => $conn->calendar_id])->save();
            }
        } catch (\Throwable $e) {
            \Log::warning('No se pudo sincronizar la cita con Google Calendar: '.$e->getMessage());
        }
    }

    private function removeFromCalendar(Appointment $appt): void
    {
        if (! $appt->google_event_id || ! $appt->doctor_id) {
            return;
        }
        $conn = CalendarConnection::where('user_id', $appt->doctor_id)->first();
        if ($conn && $this->calendar->isConfigured()) {
            try {
                $this->calendar->deleteEvent($conn, $appt->google_event_id, $appt->google_calendar_id);
                $appt->forceFill(['google_event_id' => null])->save();
            } catch (\Throwable $e) {
                \Log::warning('No se pudo borrar el evento de Google Calendar: '.$e->getMessage());
            }
        }
    }

    // ---------- helpers ----------
    /** Verifica que el actor puede agendar para este paciente (staff clínico o responsable/paciente). */
    private function resolvePatient(Request $request, string $patientId): Patient
    {
        $actor = $request->user();
        $patient = Patient::findOrFail($patientId);

        if ($actor->is_system_admin) {
            return $patient;
        }
        if ($actor->isClinician()) {
            if ($patient->tenant_id !== $actor->tenant_id) {
                throw ValidationException::withMessages(['patient_id' => ['Paciente de otra clínica.']]);
            }

            return $patient;
        }
        // Portal (paciente/responsable): solo su propio paciente o dependientes.
        $allowed = $patient->user_id === $actor->id
            || $actor->guardianships()->where('patient_id', $patient->id)->exists();
        if (! $allowed) {
            throw ValidationException::withMessages(['patient_id' => ['No puedes agendar para este paciente.']]);
        }

        return $patient;
    }

    private function present(Appointment $a): array
    {
        return [
            'id' => $a->id,
            'patient_id' => $a->patient_id,
            'patient' => $a->patient?->full_name,
            'doctor_id' => $a->doctor_id,
            'doctor' => $a->doctor ? $a->doctor->fullName() : null,
            'starts_at' => $a->starts_at?->toIso8601String(),
            'ends_at' => $a->ends_at?->toIso8601String(),
            'reason' => $a->reason,
            'notes' => $a->notes,
            'status' => $a->status,
            'estimated_cost' => $a->estimated_cost,
            'synced' => (bool) $a->google_event_id,
            'treatments' => $a->relationLoaded('treatments') ? $a->treatments->map(fn ($t) => [
                'id' => $t->id,
                'name' => $t->name,
                'tooth_number' => $t->tooth_number,
                'price' => $t->price,
                'status' => $t->status,
                'duration_minutes' => $t->treatment?->duration_minutes ?? 30,
            ])->values() : [],
        ];
    }

    private function findScoped(Request $request, string $id): Appointment
    {
        $query = Appointment::query();
        $this->scopeTenant($request, $query);

        return $query->findOrFail($id);
    }
}
