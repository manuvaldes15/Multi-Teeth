<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Permission;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PermissionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $actor = $request->user();

        $query = Permission::query();
        if (! $actor->is_system_admin) {
            $query->where(function ($q) use ($actor) {
                $q->whereNull('tenant_id')->orWhere('tenant_id', $actor->tenant_id);
            });
        }

        $permissions = $query->orderBy('slug')->get(['id', 'name', 'slug', 'description', 'is_system']);

        return response()->json(['success' => true, 'data' => $permissions]);
    }
}
