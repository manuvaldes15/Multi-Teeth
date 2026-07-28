<?php

use App\Http\Controllers\Admin\AuditController;
use App\Http\Controllers\Admin\PermissionController;
use App\Http\Controllers\Admin\RoleController;
use App\Http\Controllers\Admin\TenantController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\Clinical\AppointmentController;
use App\Http\Controllers\Clinical\CalendarController;
use App\Http\Controllers\Clinical\ClinicDirectoryController;
use App\Http\Controllers\Clinical\DentalConditionController;
use App\Http\Controllers\Clinical\DiseaseController;
use App\Http\Controllers\Clinical\GuardianshipController;
use App\Http\Controllers\Clinical\OdontogramController;
use App\Http\Controllers\Clinical\PatientAttachmentController;
use App\Http\Controllers\Clinical\PatientContactController;
use App\Http\Controllers\Clinical\PatientController;
use App\Http\Controllers\Clinical\PatientFamilyController;
use App\Http\Controllers\Clinical\PortalController;
use App\Http\Controllers\Clinical\PatientTreatmentController;
use App\Http\Controllers\Clinical\BudgetController;
use App\Http\Controllers\Clinical\ToothConditionController;
use App\Http\Controllers\Clinical\TreatmentController;
use App\Http\Controllers\PublicController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Rutas públicas
|--------------------------------------------------------------------------
*/
Route::get('/health', [PublicController::class, 'health']);

Route::prefix('public')->group(function () {
    Route::get('/tenants', [PublicController::class, 'tenants']); // landing guest
});

// Callback público de Google OAuth (Google redirige aquí tras el consentimiento).
Route::get('/calendar/google/callback', [CalendarController::class, 'callback']);

/*
|--------------------------------------------------------------------------
| Autenticación
|--------------------------------------------------------------------------
*/
Route::prefix('auth')->group(function () {
    // Públicas — con rate limiting para frenar fuerza bruta.
    Route::middleware('throttle:auth')->group(function () {
        Route::post('/login', [AuthController::class, 'login']);
        Route::post('/register', [AuthController::class, 'register']);
        Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
        Route::post('/reset-password', [AuthController::class, 'resetPassword']);
    });

    // Autenticadas
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/change-password', [AuthController::class, 'changePassword']);
        Route::post('/logout', [AuthController::class, 'logout']);
    });
});

/*
|--------------------------------------------------------------------------
| Panel admin (protegido por permisos)
|--------------------------------------------------------------------------
*/
Route::prefix('admin')->middleware('auth:sanctum')->group(function () {
    // Usuarios
    Route::get('/users', [UserController::class, 'index'])->middleware('permission:users.view');
    Route::post('/users', [UserController::class, 'store'])->middleware('permission:users.create');
    Route::get('/users/{id}', [UserController::class, 'show'])->middleware('permission:users.view');
    Route::patch('/users/{id}', [UserController::class, 'update'])->middleware('permission:users.edit');
    Route::post('/users/{id}/change-password', [UserController::class, 'changePassword'])->middleware('permission:users.change_password');
    Route::post('/users/{id}/toggle-block', [UserController::class, 'toggleBlock'])->middleware('permission:users.block');

    // Roles
    Route::get('/roles', [RoleController::class, 'index'])->middleware('permission:roles.view');
    Route::post('/roles', [RoleController::class, 'store'])->middleware('permission:roles.manage');
    Route::patch('/roles/{id}', [RoleController::class, 'update'])->middleware('permission:roles.manage');
    Route::delete('/roles/{id}', [RoleController::class, 'destroy'])->middleware('permission:roles.manage');

    // Permisos y tenants (catálogos)
    Route::get('/permissions', [PermissionController::class, 'index'])->middleware('permission:roles.view');
    Route::get('/tenants', [TenantController::class, 'index'])->middleware('permission:users.view');

    // Gestión de clínicas (branding: logo/banner)
    Route::get('/clinics', [TenantController::class, 'index'])->middleware('permission:clinics.manage');
    Route::post('/clinics', [TenantController::class, 'store'])->middleware('permission:clinics.manage');
    Route::patch('/clinics/{id}', [TenantController::class, 'update'])->middleware('permission:clinics.manage');
    Route::delete('/clinics/{id}', [TenantController::class, 'destroy'])->middleware('permission:clinics.manage');
    Route::post('/clinics/{id}/logo', [TenantController::class, 'uploadLogo'])->middleware('permission:clinics.manage');
    Route::post('/clinics/{id}/banner', [TenantController::class, 'uploadBanner'])->middleware('permission:clinics.manage');

    // Auditoría
    Route::get('/audit-logs', [AuditController::class, 'index'])->middleware('permission:audit.view');
});

/*
|--------------------------------------------------------------------------
| Módulo clínico (pacientes, odontograma, tratamientos, citas...)
|--------------------------------------------------------------------------
*/
Route::prefix('clinic')->middleware('auth:sanctum')->group(function () {
    // Directorio para selectores
    Route::get('/doctors', [ClinicDirectoryController::class, 'doctors'])->middleware('permission:patients.view');
    Route::get('/portal-users', [ClinicDirectoryController::class, 'portalUsers'])->middleware('permission:patients.access');

    // Pacientes
    Route::get('/patients', [PatientController::class, 'index'])->middleware('permission:patients.view');
    Route::post('/patients', [PatientController::class, 'store'])->middleware('permission:patients.create');
    Route::get('/patients/{id}', [PatientController::class, 'show'])->middleware('permission:patients.view');
    Route::patch('/patients/{id}', [PatientController::class, 'update'])->middleware('permission:patients.edit');
    Route::delete('/patients/{id}', [PatientController::class, 'destroy'])->middleware('permission:patients.delete');
    Route::post('/patients/{id}/photo', [PatientController::class, 'uploadPhoto'])->middleware('permission:patients.edit');

    // Contactos (responsables informativos)
    Route::post('/patients/{id}/contacts', [PatientContactController::class, 'store'])->middleware('permission:patients.edit');
    Route::patch('/patients/{id}/contacts/{contactId}', [PatientContactController::class, 'update'])->middleware('permission:patients.edit');
    Route::delete('/patients/{id}/contacts/{contactId}', [PatientContactController::class, 'destroy'])->middleware('permission:patients.edit');

    // Anexos
    Route::get('/patients/{id}/attachments', [PatientAttachmentController::class, 'index'])->middleware('permission:patients.view');
    Route::post('/patients/{id}/attachments', [PatientAttachmentController::class, 'store'])->middleware('permission:patients.edit');
    Route::delete('/patients/{id}/attachments/{attachmentId}', [PatientAttachmentController::class, 'destroy'])->middleware('permission:patients.edit');

    // Responsables con acceso (guardianship)
    Route::post('/patients/{id}/guardians', [GuardianshipController::class, 'store'])->middleware('permission:patients.access');
    Route::delete('/patients/{id}/guardians/{guardianshipId}', [GuardianshipController::class, 'destroy'])->middleware('permission:patients.access');

    // Familia: cuenta de acceso del paciente + hijos/dependientes
    Route::post('/patients/{id}/account', [PatientFamilyController::class, 'createAccount'])->middleware('permission:patients.access');
    Route::get('/patients/{id}/dependents', [PatientFamilyController::class, 'dependents'])->middleware('permission:patients.view');
    Route::post('/patients/{id}/dependents', [PatientFamilyController::class, 'addDependent'])->middleware('permission:patients.access');
    Route::delete('/patients/{id}/dependents/{childId}', [PatientFamilyController::class, 'removeDependent'])->middleware('permission:patients.access');

    // ----- Odontograma -----
    Route::get('/odontogram/catalogs', [OdontogramController::class, 'catalogs'])->middleware('permission:odontogram.view');
    Route::get('/patients/{id}/odontogram', [OdontogramController::class, 'show'])->middleware('permission:odontogram.view');
    Route::post('/patients/{id}/tooth-conditions', [ToothConditionController::class, 'store'])->middleware('permission:odontogram.edit');
    Route::delete('/patients/{id}/tooth-conditions/{tcId}', [ToothConditionController::class, 'destroy'])->middleware('permission:odontogram.edit');

    // ----- Condiciones (catálogo con color) -----
    Route::get('/conditions', [DentalConditionController::class, 'index'])->middleware('permission:odontogram.view');
    Route::post('/conditions', [DentalConditionController::class, 'store'])->middleware('permission:conditions.manage');
    Route::patch('/conditions/{id}', [DentalConditionController::class, 'update'])->middleware('permission:conditions.manage');
    Route::delete('/conditions/{id}', [DentalConditionController::class, 'destroy'])->middleware('permission:conditions.manage');

    // ----- Enfermedades (catálogo + cuadro médico) -----
    Route::get('/diseases', [DiseaseController::class, 'index'])->middleware('permission:patients.view');
    Route::post('/diseases', [DiseaseController::class, 'store'])->middleware('permission:diseases.manage');
    Route::delete('/diseases/{id}', [DiseaseController::class, 'destroy'])->middleware('permission:diseases.manage');
    Route::get('/patients/{id}/diseases', [DiseaseController::class, 'patientDiseases'])->middleware('permission:patients.view');
    Route::post('/patients/{id}/diseases', [DiseaseController::class, 'attach'])->middleware('permission:patients.edit');
    Route::delete('/patients/{id}/diseases/{patientDiseaseId}', [DiseaseController::class, 'detach'])->middleware('permission:patients.edit');

    // ----- Catálogo de tratamientos -----
    Route::get('/treatments', [TreatmentController::class, 'index'])->middleware('permission:patients.view');
    Route::post('/treatments', [TreatmentController::class, 'store'])->middleware('permission:treatments.manage');
    Route::patch('/treatments/{id}', [TreatmentController::class, 'update'])->middleware('permission:treatments.manage');
    Route::delete('/treatments/{id}', [TreatmentController::class, 'destroy'])->middleware('permission:treatments.manage');

    // ----- Tratamientos del paciente (plan + historial) -----
    Route::get('/patients/{id}/treatments', [PatientTreatmentController::class, 'index'])->middleware('permission:patients.view');
    Route::post('/patients/{id}/treatments', [PatientTreatmentController::class, 'store'])->middleware('permission:treatments.manage');
    Route::patch('/patients/{id}/treatments/{treatmentId}', [PatientTreatmentController::class, 'update'])->middleware('permission:treatments.manage');
    Route::delete('/patients/{id}/treatments/{treatmentId}', [PatientTreatmentController::class, 'destroy'])->middleware('permission:treatments.manage');

    // ----- Presupuestos -----
    Route::get('/patients/{id}/budgets', [BudgetController::class, 'index'])->middleware('permission:budgets.view');
    Route::get('/patients/{id}/budgets/{budgetId}', [BudgetController::class, 'show'])->middleware('permission:budgets.view');
    Route::post('/patients/{id}/budgets', [BudgetController::class, 'store'])->middleware('permission:budgets.manage');
    Route::patch('/patients/{id}/budgets/{budgetId}', [BudgetController::class, 'update'])->middleware('permission:budgets.manage');
    Route::delete('/patients/{id}/budgets/{budgetId}', [BudgetController::class, 'destroy'])->middleware('permission:budgets.manage');
    Route::post('/patients/{id}/budgets/{budgetId}/items', [BudgetController::class, 'addItem'])->middleware('permission:budgets.manage');
    Route::delete('/patients/{id}/budgets/{budgetId}/items/{itemId}', [BudgetController::class, 'removeItem'])->middleware('permission:budgets.manage');

    // ----- Citas -----
    Route::get('/appointments', [AppointmentController::class, 'index'])->middleware('permission:appointments.view');
    Route::get('/appointments/dashboard', [AppointmentController::class, 'dashboard'])->middleware('permission:appointments.view');
    Route::get('/appointments/{id}', [AppointmentController::class, 'show'])->middleware('permission:appointments.view');
    Route::post('/appointments', [AppointmentController::class, 'store'])->middleware('permission:appointments.create');
    Route::patch('/appointments/{id}', [AppointmentController::class, 'update'])->middleware('permission:appointments.manage');
    Route::delete('/appointments/{id}', [AppointmentController::class, 'destroy'])->middleware('permission:appointments.manage');
    Route::post('/appointments/{id}/treatments', [AppointmentController::class, 'addTreatment'])->middleware('permission:appointments.manage');
    Route::delete('/appointments/{id}/treatments/{ptId}', [AppointmentController::class, 'removeTreatment'])->middleware('permission:appointments.manage');

    // ----- Google Calendar (por doctor) -----
    Route::get('/calendar/status', [CalendarController::class, 'status'])->middleware('permission:calendar.connect');
    Route::post('/calendar/connect', [CalendarController::class, 'connect'])->middleware('permission:calendar.connect');
    Route::delete('/calendar/disconnect', [CalendarController::class, 'disconnect'])->middleware('permission:calendar.connect');
});

/*
|--------------------------------------------------------------------------
| Portal del paciente / responsable (solo lectura de lo propio o dependientes)
|--------------------------------------------------------------------------
*/
Route::prefix('portal')->middleware(['auth:sanctum', 'permission:portal.view'])->group(function () {
    Route::get('/patients', [PortalController::class, 'patients']);
    Route::get('/odontogram-catalogs', [PortalController::class, 'odontogramCatalogs']);
    Route::get('/patients/{id}/odontogram', [PortalController::class, 'odontogram']);
    Route::get('/patients/{id}/treatments', [PortalController::class, 'treatments']);
    Route::get('/patients/{id}/budgets', [PortalController::class, 'budgets']);
    Route::get('/patients/{id}/appointments', [PortalController::class, 'appointments']);
});
