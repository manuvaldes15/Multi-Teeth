<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\Role;
use App\Models\User;
use App\Support\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class UserController extends Controller
{
    /**
     * Aplica el aislamiento multi-tenant: quien no es Admin del Sistema
     * solo ve/administra usuarios de su propio tenant.
     */
    private function scopeToTenant(Request $request, $query)
    {
        $actor = $request->user();
        if (! $actor->is_system_admin) {
            $query->where('tenant_id', $actor->tenant_id);
        }

        return $query;
    }

    public function index(Request $request): JsonResponse
    {
        $query = User::with(['roles', 'tenant']);
        $this->scopeToTenant($request, $query);

        if ($request->filled('tenant_id') && $request->user()->is_system_admin) {
            $query->where('tenant_id', $request->query('tenant_id'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        if ($request->filled('role_id')) {
            $query->whereHas('roles', fn ($q) => $q->where('roles.id', $request->query('role_id')));
        }

        if ($request->filled('search')) {
            $search = '%'.$request->query('search').'%';
            $query->where(function ($q) use ($search) {
                $q->where('first_name', 'ilike', $search)
                    ->orWhere('last_name', 'ilike', $search)
                    ->orWhere('email', 'ilike', $search)
                    ->orWhere('dui', 'ilike', $search);
            });
        }

        $users = $query->orderBy('created_at', 'desc')
            ->paginate((int) $request->query('per_page', 15));

        return response()->json([
            'success' => true,
            'data' => UserResource::collection($users)->response()->getData(true),
        ]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $user = $this->findScoped($request, $id);

        return response()->json([
            'success' => true,
            'data' => new UserResource($user->load(['roles.permissions', 'tenant'])),
        ]);
    }

    /**
     * Los campos opcionales llegan como "" desde formularios; los normalizamos
     * a null para no romper validaciones (in:...) ni el índice único de DUI.
     */
    private function normalizeOptionals(Request $request): void
    {
        foreach (['sex', 'dui', 'phone'] as $field) {
            if ($request->input($field) === '') {
                $request->merge([$field => null]);
            }
        }
    }

    public function store(Request $request): JsonResponse
    {
        $actor = $request->user();
        $this->normalizeOptionals($request);

        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'password' => ['required', Password::min(8)->mixedCase()->numbers()],
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'sex' => ['nullable', Rule::in(['M', 'F', 'O'])],
            'dui' => ['nullable', 'string', 'max:20', 'unique:users,dui'],
            'phone' => ['nullable', 'string', 'max:30'],
            'tenant_id' => ['required', 'uuid', 'exists:tenants,id'],
            'role_id' => ['required', 'uuid', 'exists:roles,id'],
            'status' => ['nullable', Rule::in(['active', 'inactive', 'blocked'])],
        ]);

        // Un no-admin solo puede crear dentro de su propio tenant.
        if (! $actor->is_system_admin && $data['tenant_id'] !== $actor->tenant_id) {
            throw ValidationException::withMessages([
                'tenant_id' => ['Solo puedes crear usuarios en tu propia entidad.'],
            ]);
        }

        if (User::where('tenant_id', $data['tenant_id'])->where('email', $data['email'])->exists()) {
            throw ValidationException::withMessages([
                'email' => ['Ya existe un usuario con este correo en la entidad.'],
            ]);
        }

        $user = User::create([
            'tenant_id' => $data['tenant_id'],
            'email' => $data['email'],
            'password' => Hash::make($data['password']),
            'first_name' => $data['first_name'],
            'last_name' => $data['last_name'],
            'sex' => $data['sex'] ?? null,
            'dui' => $data['dui'] ?? null,
            'phone' => $data['phone'] ?? null,
            'status' => $data['status'] ?? 'active',
            'password_changed_at' => now(),
        ]);

        $user->roles()->sync([$data['role_id']]);

        AuditLogger::log('user_created', $actor, 'User', $user->id, ['new' => $user->only(['email', 'first_name', 'last_name'])]);

        return response()->json([
            'success' => true,
            'data' => new UserResource($user->load(['roles', 'tenant'])),
        ], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $actor = $request->user();
        $user = $this->findScoped($request, $id);
        $this->normalizeOptionals($request);

        $data = $request->validate([
            'first_name' => ['sometimes', 'string', 'max:100'],
            'last_name' => ['sometimes', 'string', 'max:100'],
            'sex' => ['nullable', Rule::in(['M', 'F', 'O'])],
            'dui' => ['nullable', 'string', 'max:20', Rule::unique('users', 'dui')->ignore($user->id)],
            'phone' => ['nullable', 'string', 'max:30'],
            'email' => ['sometimes', 'email', 'max:255'],
            'status' => ['sometimes', Rule::in(['active', 'inactive', 'blocked'])],
            'role_id' => ['sometimes', 'uuid', 'exists:roles,id'],
            'tenant_id' => ['sometimes', 'uuid', 'exists:tenants,id'],
        ]);

        // Solo el Admin del Sistema puede reasignar el tenant de un usuario.
        if (isset($data['tenant_id']) && ! $actor->is_system_admin) {
            unset($data['tenant_id']);
        }

        $before = $user->only(['first_name', 'last_name', 'email', 'status', 'phone', 'dui', 'sex']);

        $user->fill(collect($data)->except('role_id')->all());
        $user->save();

        if (isset($data['role_id'])) {
            $user->roles()->sync([$data['role_id']]);
        }

        AuditLogger::log('user_updated', $actor, 'User', $user->id, [
            'old' => $before,
            'new' => $user->only(['first_name', 'last_name', 'email', 'status', 'phone', 'dui', 'sex']),
        ]);

        return response()->json([
            'success' => true,
            'data' => new UserResource($user->fresh()->load(['roles', 'tenant'])),
        ]);
    }

    public function changePassword(Request $request, string $id): JsonResponse
    {
        $actor = $request->user();
        $user = $this->findScoped($request, $id);

        $data = $request->validate([
            'password' => ['required', Password::min(8)->mixedCase()->numbers()],
        ]);

        $user->forceFill([
            'password' => Hash::make($data['password']),
            'password_changed_at' => now(),
        ])->save();

        // Invalida sesiones activas del usuario afectado.
        $user->tokens()->delete();

        AuditLogger::log('user_password_changed_by_admin', $actor, 'User', $user->id);

        return response()->json([
            'success' => true,
            'message' => 'Contraseña del usuario actualizada.',
        ]);
    }

    public function toggleBlock(Request $request, string $id): JsonResponse
    {
        $actor = $request->user();
        $user = $this->findScoped($request, $id);

        if ($user->id === $actor->id) {
            throw ValidationException::withMessages([
                'status' => ['No puedes bloquearte a ti mismo.'],
            ]);
        }

        $user->status = $user->status === 'blocked' ? 'active' : 'blocked';
        $user->save();

        if ($user->status === 'blocked') {
            $user->tokens()->delete();
        }

        AuditLogger::log($user->status === 'blocked' ? 'user_blocked' : 'user_unblocked', $actor, 'User', $user->id);

        return response()->json([
            'success' => true,
            'data' => new UserResource($user->load(['roles', 'tenant'])),
        ]);
    }

    private function findScoped(Request $request, string $id): User
    {
        $query = User::query();
        $this->scopeToTenant($request, $query);

        return $query->findOrFail($id);
    }
}
