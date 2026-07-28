# AUTH-HUB: Microservicio de Autenticación Multi-Tenant
**Versión: 1.0 | Estado: IMPLEMENTADO Y FUNCIONAL**

---

## ✅ ESTADO REAL DE IMPLEMENTACIÓN (leer primero)

El proyecto está **construido y verificado** con `docker compose up`. Diferencias frente a la
especificación original de más abajo (que se mantiene como referencia de diseño):

- **Backend: Laravel 13 / PHP 8.3** (Composer instaló la versión vigente; misma estructura que 11).
- **Frontend: React 19 + Vite + TailwindCSS**, gestor de paquetes **pnpm** (no npm).
- **Drivers sin dependencias externas**: `SESSION_DRIVER=file`, `CACHE_STORE=file`, `QUEUE_CONNECTION=sync`.
- **Auth por tokens Bearer de Sanctum** (no cookies SPA) → CORS simple entre Render y Vercel.
- **PKs en UUID**; email único por tenant; soft-deletes en users/tenants.
- **Reset de contraseña**: tabla propia `password_resets` con token **hasheado (sha256)**, un solo
  uso y expiración de 1h. Correo por defecto `MAIL_MAILER=log` (enlace en `storage/logs/laravel.log`).
- **8 usuarios** (todos `SecurePass123!`): 1 admin del sistema, 2 dueños, 2 auditores, 2 usuarios
  finales, 1 invitado — repartidos entre los tenants `fosalud` y `testagency`.
- **Permisos reales** (asignables a roles desde el panel): `dashboard.view`, `users.view`,
  `users.create`, `users.edit`, `users.block`, `users.change_password`, `roles.view`,
  `roles.manage`, `permissions.view`, `permissions.manage`, `audit.view`, `profile.edit`.
- **Estructura**: `backend/` (Laravel) y `frontend/` (React) en la raíz; `docker-compose.yml`,
  `render.yaml` y `README.md` documentan arranque y despliegue.

Rutas clave del código: `backend/app/Http/Controllers` (Auth + Admin), `backend/routes/api.php`,
`backend/database/seeders/AuthHubSeeder.php`, `frontend/src/pages`, `frontend/src/stores`.

### 🦷 Capa de Clínica Dental (construida sobre AUTH-HUB)

El sistema se extendió a una **clínica dental multi-tenant** (cada tenant = una **clínica**). Roles:
`admin` (sistema), `owner` (**Doctor Dueño**), `doctor` (asociado), `auditor`, `end_user`
(**Paciente/Responsable**, portal), `guest`.

Módulos y rutas backend (todas bajo `backend/app/Http/Controllers/Clinical/`):
- **Pacientes** (`PatientController`): ficha con foto/DUI/nacimiento/**dentición auto por edad + override**,
  contactos (`PatientContactController`), responsables con login (`GuardianshipController`),
  anexos (`PatientAttachmentController`, disco `public`). Rutas `/api/clinic/patients*`.
- **Odontograma** (`OdontogramController`, `ToothConditionController`): notación FDI; catálogos
  `dental_conditions` (color), `tooth_surfaces`, `condition_states`; `dental_exams`, `tooth_conditions`.
  Frontend: `frontend/src/components/odontogram/*` + `frontend/src/lib/odontogram.ts`.
- **Enfermedades** (`DiseaseController`): catálogo + cuadro médico del paciente.
- **Tratamientos** (`TreatmentController`, `PatientTreatmentController`): catálogo general/específico
  con precio; asignación a dientes con estado planned/in_progress/done. **Presupuestos**
  (`BudgetController`): `budgets` + `budget_items`, total en USD.
- **Citas** (`AppointmentController`): agenda + dashboard; sincroniza con **Google Calendar** por doctor
  (`CalendarController` + `App\Support\GoogleCalendarService`, OAuth vía HTTP; `calendar_connections`
  con tokens cifrados). Degrada con elegancia si faltan `GOOGLE_CLIENT_ID/SECRET`.
- **Portal** (`PortalController`, `/api/portal/*`, permiso `portal.view`): un paciente/responsable ve
  solo lo suyo o de sus dependientes (odontograma, tratamientos, presupuestos, citas) y crea citas.

**Estado inicial LIMPIO:** `AuthHubSeeder` crea 1 "Clínica Principal", roles/permisos y **un solo
usuario admin** (`manuel.valdes@catolica.edu.sv` / `SecurePass123!`, `is_system_admin`). `DentalSeeder`
solo carga catálogos base (condiciones del odontograma con color, superficies, estados, enfermedades).
Sin pacientes/tratamientos/citas de demo. Ver `FLUJO.md` para el paso a paso. Para reiniciar la base:
`docker compose exec backend php artisan migrate:fresh --seed --force`.

---

## 🎯 OBJETIVO PRINCIPAL

Crear un **microservicio de autenticación 100% funcional, minimalista y elegante** que funcione con cualquier aplicación. Sistema multi-tenant con roles dinámicos, gestión de usuarios, y recuperación de contraseñas via email.

---

## 📋 STACK TECNOLÓGICO

### Backend
- **Framework**: Laravel 11
- **API**: REST (JSON responses)
- **Autenticación**: Laravel Sanctum (Token-based)
- **Base de datos**: PostgreSQL 15
- **Email**: Mailtrap/SendGrid (configurable)
- **Hashing**: bcrypt (nativo de Laravel)
- **Validación**: Form Requests + Custom Rules
- **Testing**: PHPUnit (opcional pero recomendado)

### Frontend
- **Framework**: React 18
- **Lenguaje**: TypeScript
- **Build tool**: Vite
- **UI Library**: Headless (CSS Modules + TailwindCSS)
- **State Management**: Zustand (minimalista)
- **HTTP Client**: axios con interceptores
- **Tema**: Sistema de tema claro/oscuro (localStorage)
- **Responsive**: Mobile-first design

### Infraestructura
- **Containerización**: Docker + Docker Compose
- **Reverse Proxy**: Nginx (separación frontend/backend)
- **Deployment**: Render (backend) + Vercel (frontend)
- **CI/CD**: GitHub Actions (opcional)

---

## 🏗️ ARQUITECTURA MULTI-TENANT

### Jerarquía de Usuarios y Roles

```
┌─────────────────────────────────────────────┐
│         SISTEMA (SuperAdmin)                │
│  - Gestiona TODO el AUTH-HUB               │
│  - Puede acceder a cualquier tenant        │
└──────────────────┬──────────────────────────┘
                   │
     ┌─────────────┼─────────────┐
     │             │             │
┌────▼────┐  ┌────▼────┐  ┌────▼────┐
│ TENANT 1│  │ TENANT 2│  │ TENANT N│
│(Agencia)│  │(Empresa)│  │(Entidad)│
└────┬────┘  └────┬────┘  └────┬────┘
     │            │            │
     ├─ Admin (full control del tenant)
     ├─ Owner (agencia/empresa - menos privs que admin)
     ├─ Auditor (asociado a owner)
     ├─ End User (usuario final)
     └─ Guest (solo lectura - sin registro)
```

### Matriz de Permisos

| Rol | Usuarios | Roles | Auditoria | Datos | Contraseña |
|-----|----------|-------|-----------|-------|-----------|
| **ADMIN SISTEMA** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Admin Tenant** | ✅ (su tenant) | ✅ (su tenant) | ✅ | ✅ | ✅ |
| **Owner** | ✅ (sus users) | ❌ | ✅ | ✅ | ✅ |
| **Auditor** | ❌ | ❌ | ✅ | ✅ | ❌ |
| **End User** | ❌ | ❌ | ❌ | Parcial | ✅ (su perfil) |
| **Guest** | ❌ | ❌ | ❌ | ✅ (públicos) | ❌ |

---

## 📊 ESQUEMA DE BASE DE DATOS

### Tablas Principales

#### 1. `tenants`
```sql
id (UUID PK)
name (VARCHAR) -- "Ministerio de Salud", "Agencia X"
slug (VARCHAR UNIQUE)
status (ENUM: active, inactive, suspended)
created_at, updated_at
```

#### 2. `users`
```sql
id (UUID PK)
tenant_id (FK -> tenants)
email (VARCHAR UNIQUE)
password (HASHED)
first_name, last_name
sex (ENUM: M, F, O)
dui (VARCHAR UNIQUE NULLABLE)
phone (VARCHAR NULLABLE)
avatar_url (TEXT NULLABLE)
status (ENUM: active, inactive, blocked)
password_changed_at (TIMESTAMP NULLABLE)
last_login_at (TIMESTAMP NULLABLE)
created_at, updated_at
UNIQUE(tenant_id, email) -- Email único dentro del tenant
```

#### 3. `roles`
```sql
id (UUID PK)
tenant_id (FK -> tenants) -- NULL = sistema
name (VARCHAR) -- "Editor", "Viewer", "Manager"
slug (VARCHAR) -- slugified name
description (TEXT NULLABLE)
is_system (BOOLEAN) -- true = inmutable
created_at, updated_at
UNIQUE(tenant_id, slug)
```

#### 4. `role_user` (Polymorphic)
```sql
user_id (FK -> users) PK
role_id (FK -> roles) PK
assigned_at (TIMESTAMP)
```

#### 5. `permissions`
```sql
id (UUID PK)
tenant_id (FK -> tenants) -- NULL = sistema
name (VARCHAR)
slug (VARCHAR) -- "users.view", "users.edit", "roles.manage"
description (TEXT NULLABLE)
is_system (BOOLEAN)
created_at, updated_at
UNIQUE(tenant_id, slug)
```

#### 6. `permission_role`
```sql
permission_id (FK -> permissions) PK
role_id (FK -> roles) PK
assigned_at (TIMESTAMP)
```

#### 7. `password_resets`
```sql
id (UUID PK)
user_id (FK -> users)
token (VARCHAR UNIQUE)
created_at
expires_at (TIMESTAMP)
used_at (TIMESTAMP NULLABLE)
```

#### 8. `audit_logs`
```sql
id (UUID PK)
tenant_id (FK -> tenants)
user_id (FK -> users NULLABLE)
action (VARCHAR) -- "login", "user_created", "role_changed"
subject_type (VARCHAR) -- "User", "Role", "Permission"
subject_id (UUID NULLABLE)
changes (JSONB) -- {"old": {...}, "new": {...}}
ip_address (VARCHAR NULLABLE)
user_agent (TEXT NULLABLE)
created_at
```

#### 9. `guest_access_tokens`
```sql
id (UUID PK)
tenant_id (FK -> tenants)
token (VARCHAR UNIQUE)
expires_at (TIMESTAMP)
created_at
```

---

## 👥 DATOS INICIALES (SEEDERS)

### 8 Usuarios Pre-cargados

#### Tenant: FOSALUD (Central)

| ID | Email | Rol | Nombre | Contraseña |
|----|-------|-----|--------|-----------|
| 1 | admin@fosalud.sv | ADMIN SISTEMA | Admin Master | SecurePass123! |
| 2 | owner1@fosalud.sv | Owner | Dr. Javier López | SecurePass123! |
| 3 | auditor1@fosalud.sv | Auditor | Lic. María González | SecurePass123! |
| 4 | user1@fosalud.sv | End User | Juan Pérez | SecurePass123! |

#### Tenant: TestAgency

| ID | Email | Rol | Nombre | Contraseña |
|----|-------|-----|--------|-----------|
| 5 | admin@testagency.sv | Admin Tenant | Admin Agencia | SecurePass123! |
| 6 | owner2@testagency.sv | Owner | Ing. Carlos Soto | SecurePass123! |
| 7 | auditor2@testagency.sv | Auditor | Contador Pedro | SecurePass123! |
| 8 | guest@public.sv | Guest | Visitante | N/A |

---

## 🔐 FLUJOS DE AUTENTICACIÓN

### 1. LOGIN
```
POST /api/auth/login
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "tenant_slug": "fosalud" (opcional)
}

Response 200:
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "first_name": "Juan",
      "last_name": "Pérez",
      "roles": ["End User"],
      "permissions": ["users.view"]
    },
    "token": "eyJ0eXAi...",
    "expires_in": 2592000
  }
}
```

### 2. REGISTER
```
POST /api/auth/register
{
  "email": "newuser@example.com",
  "password": "SecurePass123!",
  "password_confirmation": "SecurePass123!",
  "first_name": "Carlos",
  "last_name": "Morales",
  "tenant_slug": "fosalud",
  "phone": "+503 7777-0000"
}

Validaciones:
- Email único
- Contraseña fuerte (8+ chars, mayúscula, número)
- Tenant existe y activo
```

### 3. FORGOT PASSWORD
```
POST /api/auth/forgot-password
{ "email": "user@example.com" }

Envía email con enlace de reset válido 1 hora
```

### 4. RESET PASSWORD
```
POST /api/auth/reset-password
{
  "email": "user@example.com",
  "token": "abc123...",
  "password": "NewPass123!",
  "password_confirmation": "NewPass123!"
}
```

### 5. CHANGE PASSWORD (autenticado)
```
POST /api/auth/change-password
Header: Authorization: Bearer {token}
{
  "current_password": "OldPass123!",
  "new_password": "NewPass123!",
  "new_password_confirmation": "NewPass123!"
}
```

---

## 👤 ADMIN DASHBOARD ENDPOINTS

### Usuarios
```
GET /api/admin/users
  ?tenant_id=uuid&role_id=uuid&status=active&search=juan&page=1
  
POST /api/admin/users/{id}/change-password
{ "password": "NewPass123!" }

PATCH /api/admin/users/{id}
{ "first_name": "Juan", "status": "active", "phone": "..." }
```

### Roles
```
GET /api/admin/roles
POST /api/admin/roles
{ "name": "Editor", "slug": "editor", "permissions": [...] }

PATCH /api/admin/roles/{id}
{ "permissions": ["uuid1", "uuid2"] }
```

### Permissions
```
GET /api/admin/permissions
POST /api/admin/permissions
{ "name": "View Users", "slug": "users.view" }
```

---

## 🎨 FRONTEND - ESTRUCTURA

```
src/
├── components/Auth/
│   ├── LoginForm.tsx
│   ├── RegisterForm.tsx
│   ├── ForgotPasswordForm.tsx
│   ├── ResetPasswordForm.tsx
│   └── ChangePasswordForm.tsx
├── components/Admin/
│   ├── UserManagement.tsx
│   ├── RoleManagement.tsx
│   └── PermissionManager.tsx
├── components/Common/
│   ├── Header.tsx
│   ├── Sidebar.tsx
│   ├── ThemeToggle.tsx
│   └── Toast.tsx
├── hooks/
│   ├── useAuth.ts
│   ├── useApi.ts
│   ├── useTheme.ts
│   └── usePermission.ts
├── stores/
│   └── authStore.ts (Zustand)
├── services/
│   ├── authService.ts
│   ├── userService.ts
│   └── api.ts
└── pages/
    ├── LoginPage.tsx
    ├── DashboardPage.tsx
    ├── AdminUsersPage.tsx
    └── AdminRolesPage.tsx
```

---

## 🌓 TEMA (DARK/LIGHT MODE)

Zustand + CSS Variables. Toggle en Header. Persistencia en localStorage.

---

## 🐳 DOCKER SETUP

```yaml
version: '3.8'
services:
  auth-api:
    build: ./backend
    ports: ["8000:8000"]
    environment:
      DB_HOST: postgres
      DB_DATABASE: auth_hub
  auth-app:
    build: ./frontend
    ports: ["3000:5173"]
    environment:
      VITE_API_URL: http://localhost:8000/api
  postgres:
    image: postgres:15-alpine
    ports: ["5432:5432"]
    environment:
      POSTGRES_DB: auth_hub
      POSTGRES_PASSWORD: postgres_secret
```

**Inicio**: `docker-compose up --build`

---

## 🚀 DEPLOYMENT

### Render Backend
1. Conectar repo GitHub
2. Build: `composer install && php artisan migrate --force`
3. Start: `php artisan serve --host=0.0.0.0 --port=$PORT`

### Vercel Frontend
1. Conectar repo GitHub
2. Framework: Vite
3. Build: `npm run build`
4. Env: `VITE_API_URL=https://auth-hub-api.render.com/api`

---

## 🔒 SEGURIDAD

✅ CORS restrictivo | ✅ Rate limiting | ✅ bcrypt hashing | ✅ Sanctum tokens
✅ SQL Injection prevention | ✅ CSRF protection | ✅ XSS escaping | ✅ Audit logging
✅ Soft deletes | ✅ Password strength validation

---

## ✅ CHECKLIST

- [ ] Estructura Laravel + Docker
- [ ] Modelos y migraciones
- [ ] Endpoints auth (login, register, forgot, reset)
- [ ] Endpoints admin (users, roles, permissions)
- [ ] Frontend components
- [ ] Theme toggle
- [ ] Testing
- [ ] Deployment setup