<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PatientAttachmentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type,
            'title' => $this->title,
            'url' => $this->url,
            'mime' => $this->mime,
            'size' => $this->size,
            'tooth_number' => $this->tooth_number,
            'notes' => $this->notes,
            'created_at' => $this->created_at,
        ];
    }
}
