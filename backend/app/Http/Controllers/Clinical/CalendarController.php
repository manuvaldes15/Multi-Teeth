<?php

namespace App\Http\Controllers\Clinical;

use App\Http\Controllers\Controller;
use App\Models\CalendarConnection;
use App\Support\GoogleCalendarService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;

class CalendarController extends Controller
{
    public function __construct(private GoogleCalendarService $calendar) {}

    /** Estado de la conexión del usuario actual. */
    public function status(Request $request): JsonResponse
    {
        $conn = CalendarConnection::where('user_id', $request->user()->id)->first();

        return response()->json([
            'success' => true,
            'data' => [
                'configured' => $this->calendar->isConfigured(),
                'connected' => (bool) $conn,
                'email' => $conn?->google_email,
            ],
        ]);
    }

    /** Devuelve la URL de consentimiento de Google. */
    public function connect(Request $request): JsonResponse
    {
        if (! $this->calendar->isConfigured()) {
            return response()->json([
                'success' => false,
                'message' => 'Google Calendar no está configurado en el servidor (faltan credenciales).',
            ], 422);
        }

        $state = Crypt::encryptString($request->user()->id);

        return response()->json(['success' => true, 'data' => ['url' => $this->calendar->authUrl($state)]]);
    }

    /** Callback público al que Google redirige tras el consentimiento. */
    public function callback(Request $request): RedirectResponse
    {
        $frontend = rtrim(config('app.frontend_url'), '/');

        if ($request->filled('error') || ! $request->filled('code') || ! $request->filled('state')) {
            return redirect("{$frontend}/app/settings?calendar=error");
        }

        try {
            $userId = Crypt::decryptString($request->query('state'));
        } catch (\Throwable $e) {
            return redirect("{$frontend}/app/settings?calendar=error");
        }

        $tokens = $this->calendar->exchangeCode($request->query('code'));
        if (! $tokens) {
            return redirect("{$frontend}/app/settings?calendar=error");
        }

        CalendarConnection::updateOrCreate(
            ['user_id' => $userId],
            [
                'provider' => 'google',
                'google_email' => $tokens['email'],
                'access_token' => $tokens['access_token'],
                // Google solo devuelve refresh_token la primera vez; conservamos el previo si no viene.
                'refresh_token' => $tokens['refresh_token'] ?: optional(CalendarConnection::where('user_id', $userId)->first())->refresh_token,
                'token_expires_at' => now()->addSeconds($tokens['expires_in']),
                'calendar_id' => 'primary',
            ],
        );

        return redirect("{$frontend}/app/settings?calendar=connected");
    }

    public function disconnect(Request $request): JsonResponse
    {
        CalendarConnection::where('user_id', $request->user()->id)->delete();

        return response()->json(['success' => true, 'message' => 'Google Calendar desconectado.']);
    }
}
