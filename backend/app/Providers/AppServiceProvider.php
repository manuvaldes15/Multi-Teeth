<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Rate limit para endpoints de autenticación: frena fuerza bruta.
        // 10 intentos por minuto, por combinación de IP + email.
        RateLimiter::for('auth', function (Request $request) {
            $key = $request->input('email').'|'.$request->ip();

            return [
                Limit::perMinute(10)->by($key),
                Limit::perMinute(30)->by($request->ip()),
            ];
        });
    }
}
