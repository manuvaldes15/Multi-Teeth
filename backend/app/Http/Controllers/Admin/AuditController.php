<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuditController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $actor = $request->user();

        $query = AuditLog::with('user:id,first_name,last_name,email');
        if (! $actor->is_system_admin) {
            $query->where('tenant_id', $actor->tenant_id);
        }

        if ($request->filled('action')) {
            $query->where('action', $request->query('action'));
        }

        $logs = $query->orderBy('created_at', 'desc')
            ->paginate((int) $request->query('per_page', 20));

        return response()->json(['success' => true, 'data' => $logs]);
    }
}
