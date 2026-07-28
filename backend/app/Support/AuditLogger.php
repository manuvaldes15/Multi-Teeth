<?php

namespace App\Support;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\Request;

class AuditLogger
{
    /**
     * Registra una acción en la bitácora de auditoría.
     */
    public static function log(
        string $action,
        ?User $actor = null,
        ?string $subjectType = null,
        ?string $subjectId = null,
        ?array $changes = null,
        ?Request $request = null,
    ): void {
        $request ??= request();

        AuditLog::create([
            'tenant_id' => $actor?->tenant_id,
            'user_id' => $actor?->id,
            'action' => $action,
            'subject_type' => $subjectType,
            'subject_id' => $subjectId,
            'changes' => $changes,
            'ip_address' => $request?->ip(),
            'user_agent' => $request?->userAgent(),
            'created_at' => now(),
        ]);
    }
}
