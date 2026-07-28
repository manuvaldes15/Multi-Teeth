<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('users', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('tenant_id')->nullable()->constrained('tenants')->nullOnDelete();
            $table->string('email');
            $table->string('password');
            $table->string('first_name');
            $table->string('last_name');
            $table->enum('sex', ['M', 'F', 'O'])->nullable();
            $table->string('dui')->nullable()->unique();
            $table->string('phone')->nullable();
            $table->text('avatar_url')->nullable();
            $table->enum('status', ['active', 'inactive', 'blocked'])->default('active');
            // Marca al Admin del Sistema (super-admin): ve y administra TODOS los tenants.
            $table->boolean('is_system_admin')->default(false);
            $table->timestamp('email_verified_at')->nullable();
            $table->timestamp('password_changed_at')->nullable();
            $table->timestamp('last_login_at')->nullable();
            $table->rememberToken();
            $table->timestamps();
            $table->softDeletes();

            // Email único DENTRO del tenant (multi-tenant).
            $table->unique(['tenant_id', 'email']);
        });

        // Tabla propia de reseteo por enlace (token por usuario, con expiración y uso).
        Schema::create('password_resets', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('token')->unique();
            $table->timestamp('expires_at');
            $table->timestamp('used_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('password_resets');
        Schema::dropIfExists('users');
    }
};
