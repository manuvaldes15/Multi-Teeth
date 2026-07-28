<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CalendarConnection extends Model
{
    use HasUuids;

    protected $fillable = [
        'user_id', 'provider', 'google_email',
        'access_token', 'refresh_token', 'token_expires_at', 'calendar_id',
    ];

    protected $hidden = ['access_token', 'refresh_token'];

    protected function casts(): array
    {
        return [
            // Cifrado en reposo con la APP_KEY.
            'access_token' => 'encrypted',
            'refresh_token' => 'encrypted',
            'token_expires_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function isExpired(): bool
    {
        return ! $this->token_expires_at || $this->token_expires_at->subMinute()->isPast();
    }
}
