<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'tenant_id' => $this->tenant_id,
            'tenant' => $this->whenLoaded('tenant', fn () => $this->tenant ? [
                'id' => $this->tenant->id,
                'name' => $this->tenant->name,
                'slug' => $this->tenant->slug,
                'logo_url' => $this->tenant->logo_url,
                'banner_url' => $this->tenant->banner_url,
            ] : null),
            'email' => $this->email,
            'first_name' => $this->first_name,
            'last_name' => $this->last_name,
            'full_name' => $this->fullName(),
            'sex' => $this->sex,
            'dui' => $this->dui,
            'phone' => $this->phone,
            'avatar_url' => $this->avatar_url,
            'status' => $this->status,
            'is_system_admin' => $this->is_system_admin,
            'last_login_at' => $this->last_login_at,
            'created_at' => $this->created_at,
            'roles' => $this->whenLoaded('roles', fn () => $this->roles->map(fn ($r) => [
                'id' => $r->id,
                'name' => $r->name,
                'slug' => $r->slug,
            ])),
            'permissions' => $this->when(
                $this->relationLoaded('roles'),
                fn () => $this->is_system_admin
                    ? ['*']
                    : $this->permissionSlugs(),
            ),
        ];
    }
}
