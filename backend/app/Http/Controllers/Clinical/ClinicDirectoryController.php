<?php

namespace App\Http\Controllers\Clinical;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\Concerns\ScopesToTenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ClinicDirectoryController extends Controller
{
    use ScopesToTenant;

    /** Doctores (dueño + asociados + admin) de la clínica, para el selector de "doctor responsable". */
    public function doctors(Request $request): JsonResponse
    {
        $query = User::query()->where(function ($q) {
            $q->whereHas('roles', fn ($r) => $r->whereIn('slug', ['owner', 'doctor']))
                ->orWhere('is_system_admin', true);
        });
        $this->scopeTenant($request, $query);

        return response()->json([
            'success' => true,
            'data' => $query->orderBy('first_name')->get(['id', 'first_name', 'last_name', 'email'])
                ->map(fn ($u) => ['id' => $u->id, 'full_name' => $u->fullName(), 'email' => $u->email]),
        ]);
    }

    /** Usuarios con acceso de portal (paciente/responsable), para vincular como responsables. */
    public function portalUsers(Request $request): JsonResponse
    {
        $query = User::query()->whereHas('roles', fn ($q) => $q->where('slug', 'end_user'));
        $this->scopeTenant($request, $query);

        if ($request->filled('search')) {
            $s = '%'.$request->query('search').'%';
            $query->where(fn ($q) => $q->where('first_name', 'ilike', $s)
                ->orWhere('last_name', 'ilike', $s)->orWhere('email', 'ilike', $s));
        }

        return response()->json([
            'success' => true,
            'data' => $query->orderBy('first_name')->limit(20)->get(['id', 'first_name', 'last_name', 'email'])
                ->map(fn ($u) => ['id' => $u->id, 'full_name' => $u->fullName(), 'email' => $u->email]),
        ]);
    }
}
