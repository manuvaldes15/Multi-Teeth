<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Support\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

class TenantController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $actor = $request->user();

        // Admin del Sistema ve todas; el resto solo la suya.
        $query = Tenant::withCount(['users', 'roles']);
        if (! $actor->is_system_admin) {
            $query->where('id', $actor->tenant_id);
        }

        return response()->json([
            'success' => true,
            'data' => $query->orderBy('name')->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        // Solo el Admin del Sistema crea nuevas clínicas.
        if (! $request->user()->is_system_admin) {
            throw new AccessDeniedHttpException('Solo el administrador puede crear clínicas.');
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'phone' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:150'],
            'address' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::in(['active', 'inactive', 'suspended'])],
        ]);

        $slug = $this->uniqueSlug($data['name']);
        $tenant = Tenant::create(array_merge($data, ['slug' => $slug, 'status' => $data['status'] ?? 'active']));

        AuditLogger::log('clinic_created', $request->user(), 'Tenant', $tenant->id, ['new' => ['name' => $tenant->name]]);

        return response()->json(['success' => true, 'data' => $tenant->loadCount('users')], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $tenant = $this->authorizeEdit($request, $id);

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:150'],
            'phone' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:150'],
            'address' => ['nullable', 'string', 'max:255'],
            'status' => ['sometimes', Rule::in(['active', 'inactive', 'suspended'])],
        ]);

        // Solo el admin puede cambiar el estado de la clínica.
        if (! $request->user()->is_system_admin) {
            unset($data['status']);
        }

        $tenant->update($data);

        return response()->json(['success' => true, 'data' => $tenant->loadCount('users')]);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        if (! $request->user()->is_system_admin) {
            throw new AccessDeniedHttpException('Solo el administrador puede eliminar clínicas.');
        }
        $tenant = Tenant::withCount('users')->findOrFail($id);
        if ($tenant->users_count > 0) {
            throw ValidationException::withMessages(['clinic' => ['No se puede eliminar: la clínica tiene usuarios asignados.']]);
        }
        $tenant->delete();
        AuditLogger::log('clinic_deleted', $request->user(), 'Tenant', $id);

        return response()->json(['success' => true, 'message' => 'Clínica eliminada.']);
    }

    public function uploadLogo(Request $request, string $id): JsonResponse
    {
        return $this->uploadImage($request, $id, 'logo');
    }

    public function uploadBanner(Request $request, string $id): JsonResponse
    {
        return $this->uploadImage($request, $id, 'banner');
    }

    /** Clínica del usuario actual (branding para todos sus usuarios). */
    public function myClinic(Request $request): JsonResponse
    {
        $tenant = $request->user()->tenant;

        return response()->json(['success' => true, 'data' => $tenant]);
    }

    // ---------- helpers ----------
    private function uploadImage(Request $request, string $id, string $kind): JsonResponse
    {
        $tenant = $this->authorizeEdit($request, $id);
        $request->validate([$kind => ['required', 'image', 'max:4096']]);

        $column = $kind === 'logo' ? 'logo_path' : 'banner_path';
        if ($tenant->{$column}) {
            Storage::disk('public')->delete($tenant->{$column});
        }
        $path = $request->file($kind)->store("clinics/{$tenant->id}", 'public');
        $tenant->update([$column => $path]);

        return response()->json(['success' => true, 'data' => $tenant->fresh()]);
    }

    private function authorizeEdit(Request $request, string $id): Tenant
    {
        $actor = $request->user();
        $tenant = Tenant::findOrFail($id);
        // Admin edita cualquiera; un Doctor Dueño solo la suya.
        if (! $actor->is_system_admin && $tenant->id !== $actor->tenant_id) {
            throw new AccessDeniedHttpException('No puedes editar esta clínica.');
        }

        return $tenant;
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'clinica';
        $slug = $base;
        $i = 2;
        while (Tenant::where('slug', $slug)->exists()) {
            $slug = "{$base}-{$i}";
            $i++;
        }

        return $slug;
    }
}
