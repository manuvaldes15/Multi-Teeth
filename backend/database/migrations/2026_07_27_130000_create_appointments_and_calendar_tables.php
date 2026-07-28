<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('appointments', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->foreignUuid('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignUuid('doctor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignUuid('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('starts_at');
            $table->timestamp('ends_at');
            $table->string('reason')->nullable();
            $table->enum('status', ['scheduled', 'confirmed', 'completed', 'cancelled'])->default('scheduled');
            // Costo estimado = suma de los tratamientos asignados a la cita.
            $table->decimal('estimated_cost', 10, 2)->default(0);
            $table->text('notes')->nullable();
            // Sincronización con Google Calendar del doctor.
            $table->string('google_event_id')->nullable();
            $table->string('google_calendar_id')->nullable();
            $table->timestamps();

            $table->index(['tenant_id', 'starts_at']);
            $table->index(['doctor_id', 'starts_at']);
        });

        // Conexión OAuth de Google Calendar por usuario (doctor).
        Schema::create('calendar_connections', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->string('provider')->default('google');
            $table->string('google_email')->nullable();
            $table->text('access_token')->nullable();   // cifrado
            $table->text('refresh_token')->nullable();  // cifrado
            $table->timestamp('token_expires_at')->nullable();
            $table->string('calendar_id')->default('primary');
            $table->timestamps();
        });

        // FK diferida: los tratamientos del paciente pueden pertenecer a una cita.
        Schema::table('patient_treatments', function (Blueprint $table) {
            $table->foreign('appointment_id')->references('id')->on('appointments')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('patient_treatments', function (Blueprint $table) {
            $table->dropForeign(['appointment_id']);
        });
        Schema::dropIfExists('calendar_connections');
        Schema::dropIfExists('appointments');
    }
};
