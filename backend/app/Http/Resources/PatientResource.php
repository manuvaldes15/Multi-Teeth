<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

class PatientResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'tenant_id' => $this->tenant_id,
            'primary_doctor_id' => $this->primary_doctor_id,
            'user_id' => $this->user_id,
            'first_name' => $this->first_name,
            'last_name' => $this->last_name,
            'full_name' => $this->full_name,
            'dui' => $this->dui,
            'birthdate' => $this->birthdate?->toDateString(),
            'age' => $this->age,
            'sex' => $this->sex,
            'phone' => $this->phone,
            'email' => $this->email,
            'address' => $this->address,
            'photo_url' => $this->photo_path ? Storage::disk('public')->url($this->photo_path) : null,
            'dentition_type' => $this->dentition_type,
            'suggested_dentition' => $this->suggested_dentition,
            'medical_notes' => $this->medical_notes,
            'status' => $this->status,
            'created_at' => $this->created_at,
            'has_account' => ! is_null($this->user_id),
            'account_email' => $this->whenLoaded('userAccount', fn () => $this->userAccount?->email),
            'primary_doctor' => $this->whenLoaded('primaryDoctor', fn () => $this->primaryDoctor ? [
                'id' => $this->primaryDoctor->id,
                'full_name' => $this->primaryDoctor->fullName(),
            ] : null),
            'clinic' => $this->whenLoaded('tenant', fn () => [
                'id' => $this->tenant->id,
                'name' => $this->tenant->name,
            ]),
            'contacts' => PatientContactResource::collection($this->whenLoaded('contacts')),
            'attachments' => PatientAttachmentResource::collection($this->whenLoaded('attachments')),
            'guardians' => $this->whenLoaded('guardianships', fn () => $this->guardianships->map(fn ($g) => [
                'id' => $g->id,
                'user_id' => $g->user_id,
                'relationship' => $g->relationship,
                'can_manage' => $g->can_manage,
                'user' => $g->relationLoaded('user') && $g->user ? [
                    'id' => $g->user->id,
                    'full_name' => $g->user->fullName(),
                    'email' => $g->user->email,
                ] : null,
            ])),
        ];
    }
}
