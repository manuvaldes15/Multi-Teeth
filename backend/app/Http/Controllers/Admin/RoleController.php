<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\RoleResource;
use App\Models\Permission;
use App\Models\Role;
use App\Support\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class RoleController extends Controller
{
    /**
     * Roles visibles: los globales del sistema + los del propio tenant.
     */
    private function visibleQuery(Request $request)
    {
        $actor = $request->user();
        $query = Role::withCount('users')->with('permissions');

        if (! $actor->is_system_admin) {
            $query->where(function ($q) use ($actor) {
                $q->whereNull('tenant_id')->orWhere('tenant_id', $actor->tenant_id);
            });
        }

        return $query;
    }

    public function index(Request $request): JsonResponse
    {
        $roles = $this->visibleQuery($request)->orderBy('name')->get();

        return response()->json([
            'success' => true,
            'data' => RoleResource::collection($roles),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $actor = $request->user();

        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:500'],
            'permissions' => ['array'],
            'permissions.*' => ['uuid', 'exists:permissions,id'],
        ]);

        // Roles nuevos pertenecen al tenant del creador (o global si es admin del sistema con tenant).
        $tenantId = $actor->tenant_id;
        $slug = Str::slug($data['name']);

        $exists = Role::where('tenant_id', $tenantId)->where('slug', $slug)->exists();
        if ($exists) {
            throw ValidationException::withMessages(['name' => ['Ya existe un rol con ese nombre.']]);
        }

        $role = Role::create([
            'tenant_id' => $tenantId,
            'name' => $data['name'],
            'slug' => $slug,
            'description' => $data['description'] ?? null,
            'is_system' => false,
        ]);

        $role->permissions()->sync($data['permissions'] ?? []);

        AuditLogger::log('role_created', $actor, 'Role', $role->id, ['new' => ['name' => $role->name]]);

        return response()->json([
            'success' => true,
            'data' => new RoleResource($role->load('permissions')->loadCount('users')),
        ], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $actor = $request->user();
        $role = $this->visibleQuery($request)->findOrFail($id);

        if ($role->is_system) {
            // Los roles de sistema solo permiten reasignar permisos, no renombrar/eliminar.
            $data = $request->validate([
                'permissions' => ['required', 'array'],
                'permissions.*' => ['uuid', 'exists:permissions,id'],
            ]);
            $role->permissions()->sync($data['permissions']);
            AuditLogger::log('role_permissions_changed', $actor, 'Role', $role->id);

            return response()->json(['success' => true, 'data' => new RoleResource($role->load('permissions')->loadCount('users'))]);
        }

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:500'],
            'permissions' => ['sometimes', 'array'],
            'permissions.*' => ['uuid', 'exists:permissions,id'],
        ]);

        if (isset($data['name'])) {
            $role->name = $data['name'];
            $role->slug = Str::slug($data['name']);
        }
        if (array_key_exists('description', $data)) {
            $role->description = $data['description'];
        }
        $role->save();

        if (isset($data['permissions'])) {
            $role->permissions()->sync($data['permissions']);
        }

        AuditLogger::log('role_updated', $actor, 'Role', $role->id);

        return response()->json([
            'success' => true,
            'data' => new RoleResource($role->fresh()->load('permissions')->loadCount('users')),
        ]);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $actor = $request->user();
        $role = $this->visibleQuery($request)->findOrFail($id);

        if ($role->is_system) {
            throw ValidationException::withMessages(['role' => ['No se puede eliminar un rol del sistema.']]);
        }

        if ($role->users()->exists()) {
            throw ValidationException::withMessages(['role' => ['No se puede eliminar: hay usuarios con este rol.']]);
        }

        $role->delete();
        AuditLogger::log('role_deleted', $actor, 'Role', $id);

        return response()->json(['success' => true, 'message' => 'Rol eliminado.']);
    }
}
