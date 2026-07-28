<?php

namespace App\Http\Controllers;

use App\Models\Tenant;
use Illuminate\Http\JsonResponse;

class PublicController extends Controller
{
    public function health(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'service' => 'auth-hub-api',
            'status' => 'ok',
            'time' => now()->toIso8601String(),
        ]);
    }

    /**
     * Información pública de entidades para el rol Guest (sin autenticación).
     */
    public function tenants(): JsonResponse
    {
        $tenants = Tenant::where('status', 'active')
            ->withCount('users')
            ->orderBy('name')
            ->get(['id', 'name', 'slug', 'status']);

        return response()->json(['success' => true, 'data' => $tenants]);
    }
}
