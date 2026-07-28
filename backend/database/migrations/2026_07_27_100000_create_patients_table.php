<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('patients', function (Blueprint $table) {
            $table->uuid('id')->primary();
            // La clínica es el tenant (mantiene el aislamiento multi-tenant existente).
            $table->foreignUuid('tenant_id')->constrained('tenants')->cascadeOnDelete();
            // Doctor responsable del paciente (un dueño administra pacientes para otro doctor o para sí mismo).
            $table->foreignUuid('primary_doctor_id')->nullable()->constrained('users')->nullOnDelete();
            // Cuenta de login OPCIONAL del propio paciente (self-service).
            $table->foreignUuid('user_id')->nullable()->unique()->constrained('users')->nullOnDelete();

            $table->string('first_name');
            $table->string('last_name');
            $table->string('dui')->nullable();
            $table->date('birthdate')->nullable();
            $table->enum('sex', ['M', 'F', 'O'])->nullable();
            $table->string('phone')->nullable();
            $table->string('email')->nullable();
            $table->string('address')->nullable();
            $table->string('photo_path')->nullable();

            // Dentición: se sugiere por edad pero el doctor puede sobrescribirla.
            $table->enum('dentition_type', ['permanent', 'deciduous', 'mixed'])->default('permanent');

            $table->text('medical_notes')->nullable(); // alergias, notas generales
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
            $table->softDeletes();

            $table->index(['tenant_id', 'primary_doctor_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('patients');
    }
};
