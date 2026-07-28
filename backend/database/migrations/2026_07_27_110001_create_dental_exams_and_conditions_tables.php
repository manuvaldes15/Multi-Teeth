<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Examen dental (una revisión fechada del odontograma).
        Schema::create('dental_exams', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignUuid('doctor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->date('exam_date');
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        // Condición aplicada a un diente (el corazón del odontograma).
        Schema::create('tooth_conditions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignUuid('exam_id')->nullable()->constrained('dental_exams')->nullOnDelete();
            $table->unsignedSmallInteger('tooth_number'); // FDI
            $table->foreignUuid('condition_id')->constrained('dental_conditions')->cascadeOnDelete();
            $table->foreignUuid('surface_id')->nullable()->constrained('tooth_surfaces')->nullOnDelete();
            $table->foreignUuid('state_id')->nullable()->constrained('condition_states')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->foreignUuid('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['patient_id', 'tooth_number']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tooth_conditions');
        Schema::dropIfExists('dental_exams');
    }
};
