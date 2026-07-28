<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Catálogo de enfermedades (para el cuadro médico del paciente).
        Schema::create('diseases', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('tenant_id')->nullable()->constrained('tenants')->cascadeOnDelete();
            $table->string('name');
            $table->text('description')->nullable();
            $table->boolean('is_system')->default(false);
            $table->timestamps();
        });

        // Enfermedades diagnosticadas a un paciente (cuadro médico).
        Schema::create('patient_diseases', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignUuid('disease_id')->constrained('diseases')->cascadeOnDelete();
            $table->text('notes')->nullable();
            $table->date('diagnosed_at')->nullable();
            $table->timestamps();
            $table->unique(['patient_id', 'disease_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('patient_diseases');
        Schema::dropIfExists('diseases');
    }
};
