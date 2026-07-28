<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Acceso portal: un usuario responsable (que inicia sesión) ligado a un paciente dependiente.
        // Ej: una madre-usuario ve/gestiona a sus hijos-paciente.
        Schema::create('guardianships', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignUuid('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->string('relationship')->nullable(); // madre, padre, tutor...
            $table->boolean('can_manage')->default(true); // puede crear citas, etc.
            $table->timestamps();

            $table->unique(['user_id', 'patient_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('guardianships');
    }
};
