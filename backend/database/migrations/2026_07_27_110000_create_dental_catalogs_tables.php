<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Catálogo de condiciones dentales (Caries, Obturado, Corona...). Cada una con su color.
        Schema::create('dental_conditions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('tenant_id')->nullable()->constrained('tenants')->cascadeOnDelete(); // null = global
            $table->string('name');
            $table->string('code'); // slug
            $table->string('color', 9); // hex, ej #ef4444
            $table->enum('applies_to', ['tooth', 'surface', 'both'])->default('both');
            $table->boolean('has_state')->default(false);
            $table->boolean('is_system')->default(false);
            $table->unsignedSmallInteger('sort')->default(0);
            $table->timestamps();
            $table->unique(['tenant_id', 'code']);
        });

        // Superficies/áreas del diente (mesial, distal, oclusal/incisal, vestibular, lingual/palatino).
        Schema::create('tooth_surfaces', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('code')->unique();
            $table->string('name');
            $table->unsignedSmallInteger('sort')->default(0);
            $table->timestamps();
        });

        // Estados de una condición (bueno, malo, defectuoso...).
        Schema::create('condition_states', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('code')->unique();
            $table->string('name');
            $table->string('color', 9)->nullable();
            $table->unsignedSmallInteger('sort')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('condition_states');
        Schema::dropIfExists('tooth_surfaces');
        Schema::dropIfExists('dental_conditions');
    }
};
