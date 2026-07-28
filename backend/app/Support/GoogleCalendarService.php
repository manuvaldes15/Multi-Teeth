<?php

namespace App\Support;

use App\Models\Appointment;
use App\Models\CalendarConnection;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class GoogleCalendarService
{
    private const AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
    private const TOKEN = 'https://oauth2.googleapis.com/token';
    private const API = 'https://www.googleapis.com/calendar/v3';
    private const SCOPE = 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/userinfo.email';

    public function isConfigured(): bool
    {
        return ! empty(config('services.google.client_id')) && ! empty(config('services.google.client_secret'));
    }

    /** URL de consentimiento de Google. $state identifica al usuario en el callback. */
    public function authUrl(string $state): string
    {
        return self::AUTH.'?'.http_build_query([
            'client_id' => config('services.google.client_id'),
            'redirect_uri' => config('services.google.redirect_uri'),
            'response_type' => 'code',
            'scope' => self::SCOPE,
            'access_type' => 'offline',
            'prompt' => 'consent',
            'include_granted_scopes' => 'true',
            'state' => $state,
        ]);
    }

    /** Intercambia el código por tokens. Devuelve [access_token, refresh_token, expires_in, email]. */
    public function exchangeCode(string $code): ?array
    {
        $res = Http::asForm()->post(self::TOKEN, [
            'code' => $code,
            'client_id' => config('services.google.client_id'),
            'client_secret' => config('services.google.client_secret'),
            'redirect_uri' => config('services.google.redirect_uri'),
            'grant_type' => 'authorization_code',
        ]);

        if ($res->failed()) {
            Log::warning('Google token exchange falló', ['body' => $res->body()]);

            return null;
        }
        $data = $res->json();

        // Obtener el email de la cuenta conectada.
        $email = null;
        $info = Http::withToken($data['access_token'])->get('https://www.googleapis.com/oauth2/v2/userinfo');
        if ($info->ok()) {
            $email = $info->json('email');
        }

        return [
            'access_token' => $data['access_token'],
            'refresh_token' => $data['refresh_token'] ?? null,
            'expires_in' => $data['expires_in'] ?? 3600,
            'email' => $email,
        ];
    }

    /** Devuelve un access token válido, refrescándolo si expiró. */
    public function validAccessToken(CalendarConnection $conn): ?string
    {
        if (! $conn->isExpired()) {
            return $conn->access_token;
        }
        if (! $conn->refresh_token) {
            return null;
        }

        $res = Http::asForm()->post(self::TOKEN, [
            'client_id' => config('services.google.client_id'),
            'client_secret' => config('services.google.client_secret'),
            'refresh_token' => $conn->refresh_token,
            'grant_type' => 'refresh_token',
        ]);
        if ($res->failed()) {
            Log::warning('Google token refresh falló', ['body' => $res->body()]);

            return null;
        }
        $data = $res->json();
        $conn->access_token = $data['access_token'];
        $conn->token_expires_at = now()->addSeconds($data['expires_in'] ?? 3600);
        $conn->save();

        return $conn->access_token;
    }

    /** Crea o actualiza el evento de la cita. Devuelve el event id (o null si falla). */
    public function upsertEvent(CalendarConnection $conn, Appointment $appt): ?string
    {
        $token = $this->validAccessToken($conn);
        if (! $token) {
            return null;
        }

        $appt->loadMissing('patient');
        $tz = config('services.google.timezone');
        $body = [
            'summary' => 'Cita dental · '.($appt->patient?->full_name ?? 'Paciente'),
            'description' => trim(($appt->reason ? "Motivo: {$appt->reason}\n" : '').($appt->notes ?? '')),
            'start' => ['dateTime' => $appt->starts_at->toIso8601String(), 'timeZone' => $tz],
            'end' => ['dateTime' => $appt->ends_at->toIso8601String(), 'timeZone' => $tz],
        ];

        $calendarId = $conn->calendar_id ?: 'primary';

        if ($appt->google_event_id) {
            $res = Http::withToken($token)->patch(self::API."/calendars/{$calendarId}/events/{$appt->google_event_id}", $body);
        } else {
            $res = Http::withToken($token)->post(self::API."/calendars/{$calendarId}/events", $body);
        }

        if ($res->failed()) {
            Log::warning('Google Calendar upsert falló', ['body' => $res->body()]);

            return $appt->google_event_id;
        }

        return $res->json('id');
    }

    public function deleteEvent(CalendarConnection $conn, string $eventId, ?string $calendarId = null): void
    {
        $token = $this->validAccessToken($conn);
        if (! $token) {
            return;
        }
        $calendarId = $calendarId ?: ($conn->calendar_id ?: 'primary');
        Http::withToken($token)->delete(self::API."/calendars/{$calendarId}/events/{$eventId}");
    }
}
