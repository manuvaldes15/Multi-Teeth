<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Anexos: radiografías, fotos de progreso de dientes, documentos.
        Schema::create('patient_attachments', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignUuid('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->enum('type', ['radiografia', 'foto_progreso', 'documento', 'otro'])->default('otro');
            $table->string('title')->nullable();
            $table->string('file_path');
            $table->string('mime')->nullable();
            $table->unsignedInteger('size')->nullable();
            $table->unsignedSmallInteger('tooth_number')->nullable(); // FDI, si el anexo es de un diente
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('patient_attachments');
    }
};
