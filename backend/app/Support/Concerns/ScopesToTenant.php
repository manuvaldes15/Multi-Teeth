<?php

namespace App\Support\Concerns;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

trait ScopesToTenant
{
    /**
     * Restringe la consulta al tenant (clínica) del usuario, salvo que sea Admin del Sistema.
     */
    protected function scopeTenant(Request $request, Builder $query, string $column = 'tenant_id'): Builder
    {
        $actor = $request->user();
        if (! $actor->is_system_admin) {
            $query->where($column, $actor->tenant_id);
        }

        return $query;
    }
}
