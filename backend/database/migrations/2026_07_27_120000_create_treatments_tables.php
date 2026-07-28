<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Catálogo de tratamientos de la clínica.
        Schema::create('treatments', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->string('name');
            $table->text('description')->nullable();
            // general = aplica a toda la boca (limpieza, blanqueamiento); specific = a un diente puntual.
            $table->enum('type', ['general', 'specific'])->default('specific');
            $table->decimal('default_price', 10, 2)->default(0);
            // Duración estimada; suma de duraciones define la duración de una cita.
            $table->unsignedSmallInteger('duration_minutes')->default(30);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // Tratamientos asignados a un paciente (plan + historial según estado).
        Schema::create('patient_treatments', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignUuid('treatment_id')->nullable()->constrained('treatments')->nullOnDelete();
            $table->foreignUuid('doctor_id')->nullable()->constrained('users')->nullOnDelete();
            // Cita en la que se realizará este tratamiento (FK agregada en la migración de citas).
            $table->uuid('appointment_id')->nullable()->index();
            $table->string('name'); // snapshot del nombre del tratamiento
            $table->unsignedSmallInteger('tooth_number')->nullable(); // null = general
            $table->foreignUuid('surface_id')->nullable()->constrained('tooth_surfaces')->nullOnDelete();
            $table->decimal('price', 10, 2)->default(0);
            $table->enum('status', ['planned', 'in_progress', 'done', 'cancelled'])->default('planned');
            $table->date('performed_at')->nullable();
            $table->text('notes')->nullable();
            $table->foreignUuid('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['patient_id', 'status']);
            $table->index(['patient_id', 'tooth_number']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('patient_treatments');
        Schema::dropIfExists('treatments');
    }
};
