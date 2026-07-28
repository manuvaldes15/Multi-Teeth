<?php

namespace App\Http\Controllers;

use App\Http\Resources\UserResource;
use App\Mail\PasswordResetMail;
use App\Models\PasswordReset;
use App\Models\Tenant;
use App\Models\User;
use App\Support\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    /**
     * Token de acceso: 30 días (2592000s) según especificación.
     */
    private const TOKEN_TTL_MINUTES = 43200;

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
            'tenant_slug' => ['nullable', 'string'],
        ]);

        $query = User::with(['roles.permissions', 'tenant'])
            ->where('email', $data['email']);

        if (! empty($data['tenant_slug'])) {
            $tenant = Tenant::where('slug', $data['tenant_slug'])->first();
            $query->where('tenant_id', $tenant?->id);
        }

        $user = $query->first();

        // Mensaje genérico: no revela si el email existe (evita enumeración de usuarios).
        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['Las credenciales no son válidas.'],
            ]);
        }

        if ($user->status === 'blocked') {
            throw ValidationException::withMessages([
                'email' => ['Tu cuenta está bloqueada. Contacta al administrador.'],
            ]);
        }

        if ($user->status === 'inactive') {
            throw ValidationException::withMessages([
                'email' => ['Tu cuenta está inactiva.'],
            ]);
        }

        $user->forceFill(['last_login_at' => now()])->save();

        $token = $user->createToken(
            'auth-token',
            ['*'],
            now()->addMinutes(self::TOKEN_TTL_MINUTES)
        )->plainTextToken;

        AuditLogger::log('login', $user);

        return response()->json([
            'success' => true,
            'data' => [
                'user' => new UserResource($user),
                'token' => $token,
                'expires_in' => self::TOKEN_TTL_MINUTES * 60,
            ],
        ]);
    }

    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'password' => ['required', 'confirmed', Password::min(8)->mixedCase()->numbers()],
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'tenant_slug' => ['required', 'string', 'exists:tenants,slug'],
            'phone' => ['nullable', 'string', 'max:30'],
        ]);

        $tenant = Tenant::where('slug', $data['tenant_slug'])->firstOrFail();

        if ($tenant->status !== 'active') {
            throw ValidationException::withMessages([
                'tenant_slug' => ['La entidad seleccionada no está activa.'],
            ]);
        }

        // Email único dentro del tenant.
        $exists = User::where('tenant_id', $tenant->id)
            ->where('email', $data['email'])
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'email' => ['Ya existe una cuenta con este correo en esta entidad.'],
            ]);
        }

        $user = User::create([
            'tenant_id' => $tenant->id,
            'email' => $data['email'],
            'password' => $data['password'],
            'first_name' => $data['first_name'],
            'last_name' => $data['last_name'],
            'phone' => $data['phone'] ?? null,
            'status' => 'active',
            'password_changed_at' => now(),
        ]);

        // Rol por defecto para auto-registro: end_user (global).
        $endUser = \App\Models\Role::whereNull('tenant_id')->where('slug', 'end_user')->first();
        if ($endUser) {
            $user->roles()->sync([$endUser->id]);
        }

        $user->load(['roles.permissions', 'tenant']);
        $token = $user->createToken('auth-token', ['*'], now()->addMinutes(self::TOKEN_TTL_MINUTES))->plainTextToken;

        AuditLogger::log('user_registered', $user, 'User', $user->id);

        return response()->json([
            'success' => true,
            'data' => [
                'user' => new UserResource($user),
                'token' => $token,
                'expires_in' => self::TOKEN_TTL_MINUTES * 60,
            ],
        ], 201);
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'tenant_slug' => ['nullable', 'string'],
        ]);

        $query = User::where('email', $data['email']);
        if (! empty($data['tenant_slug'])) {
            $tenant = Tenant::where('slug', $data['tenant_slug'])->first();
            $query->where('tenant_id', $tenant?->id);
        }
        $user = $query->first();

        // Respuesta siempre igual, exista o no el usuario (no filtra existencia).
        if ($user && $user->status === 'active') {
            $token = Str::random(64);

            PasswordReset::create([
                'user_id' => $user->id,
                'token' => hash('sha256', $token), // se guarda hasheado
                'expires_at' => now()->addHour(),
            ]);

            $frontend = rtrim(config('app.frontend_url'), '/');
            $resetUrl = "{$frontend}/reset-password?token={$token}&email=".urlencode($user->email);

            try {
                Mail::to($user->email)->send(new PasswordResetMail($user, $resetUrl));
            } catch (\Throwable $e) {
                // Si el correo falla en desarrollo, registramos el enlace para no bloquear.
                Log::warning('No se pudo enviar el correo de reset, enlace de respaldo: '.$resetUrl, [
                    'error' => $e->getMessage(),
                ]);
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Si el correo existe, te enviamos un enlace para restablecer tu contraseña.',
        ]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'token' => ['required', 'string'],
            'password' => ['required', 'confirmed', Password::min(8)->mixedCase()->numbers()],
        ]);

        $user = User::where('email', $data['email'])->first();

        $reset = $user
            ? PasswordReset::where('user_id', $user->id)
                ->where('token', hash('sha256', $data['token']))
                ->latest()
                ->first()
            : null;

        if (! $user || ! $reset || ! $reset->isValid()) {
            throw ValidationException::withMessages([
                'token' => ['El enlace de recuperación es inválido o ya expiró.'],
            ]);
        }

        $user->forceFill([
            'password' => Hash::make($data['password']),
            'password_changed_at' => now(),
        ])->save();

        $reset->forceFill(['used_at' => now()])->save();

        // Invalida cualquier sesión previa (todos los tokens del usuario).
        $user->tokens()->delete();

        AuditLogger::log('password_reset', $user, 'User', $user->id);

        return response()->json([
            'success' => true,
            'message' => 'Tu contraseña fue restablecida. Ya puedes iniciar sesión.',
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user()->load(['roles.permissions', 'tenant']);

        return response()->json([
            'success' => true,
            'data' => ['user' => new UserResource($user)],
        ]);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'new_password' => ['required', 'confirmed', Password::min(8)->mixedCase()->numbers()],
        ]);

        $user = $request->user();

        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['La contraseña actual no es correcta.'],
            ]);
        }

        $user->forceFill([
            'password' => Hash::make($data['new_password']),
            'password_changed_at' => now(),
        ])->save();

        AuditLogger::log('password_changed', $user, 'User', $user->id);

        return response()->json([
            'success' => true,
            'message' => 'Contraseña actualizada correctamente.',
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['success' => true, 'message' => 'Sesión cerrada.']);
    }
}
