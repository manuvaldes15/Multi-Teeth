# AUTH-HUB + Clínica Dental — Sistema Multi-Tenant

Plataforma con **autenticación multi-tenant** (login, registro, recuperación de contraseña, roles y
permisos dinámicos) **y un sistema completo de gestión de clínica dental** encima: pacientes,
odontograma visual, tratamientos, presupuestos y citas con sincronización a Google Calendar.
Backend desacoplado (API REST) + frontend SPA, ambos en contenedores Docker.

> Cada **clínica** es un tenant. Un **Doctor Dueño** administra su clínica; los **Doctores** atienden
> pacientes; los **Pacientes/Responsables** entran a un portal para ver su salud dental y agendar citas.

| Capa | Stack |
|------|-------|
| Backend | Laravel 13 · PHP 8.3 · Sanctum (tokens) · PostgreSQL 15 |
| Frontend | React 19 · TypeScript · Vite · TailwindCSS · Zustand · axios |
| Infra | Docker Compose · Render (backend) · Vercel (frontend) |

---

## 🚀 Arranque rápido (Docker)

Requisito: **Docker Desktop** en ejecución.

```bash
docker compose up --build
```

Esto levanta 3 contenedores y **crea las tablas + carga los 8 usuarios automáticamente**:

| Servicio | URL |
|----------|-----|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:8000/api |
| Health check | http://localhost:8000/api/health |
| PostgreSQL | localhost:5432 |

---

## 👥 Usuarios precargados

La base arranca en **estado limpio** con un único usuario administrador:

| Correo | Rol | Contraseña |
|--------|-----|-----------|
| `manuel.valdes@catolica.edu.sv` | **Administrador del Sistema** (administra TODO) | `SecurePass123!` |

> Cambia la contraseña en **Mi perfil → Cambiar contraseña** tras el primer ingreso.
> Desde esta cuenta se crea el resto: usuarios (doctores, auditores, pacientes), pacientes,
> tratamientos, citas, etc. Consulta **`FLUJO.md`** para el paso a paso completo.
>
> Solo se conservan los catálogos base necesarios (condiciones del odontograma con colores,
> superficies, estados y enfermedades) y una **Clínica Principal** para poder registrar pacientes.

---

## 🦷 Módulos de la clínica dental

- **Pacientes** — ficha con foto, DUI, fecha de nacimiento, **dentición automática por edad** (con
  override del doctor), contactos de responsables, **responsables con acceso al portal** y **anexos**
  (radiografías, fotos de progreso).
- **Odontograma visual** — notación **FDI** (adulto 32 / niño 20), dientes SVG anatómicos, **leyenda
  de condiciones con colores** (caries, obturado, corona, implante, prótesis, exodoncia, faltante…),
  **superficies** (mesial/distal/oclusal/vestibular/lingual) y **estados** (bueno/malo/defectuoso).
  Clic en un diente → panel con condiciones, tratamientos e info; aplicar una condición colorea el diente.
- **Cuadro médico** — CRUD de enfermedades y asignación al paciente.
- **Tratamientos** — catálogo general/específico con precios, asignación a dientes, **historial** por
  estado (planeado → en curso → realizado).
- **Presupuestos** — con ítems, cantidades y total en USD; estados borrador/aprobado/rechazado.
- **Citas** — agenda por día, dashboard con las citas de hoy, y **sincronización con Google Calendar**.
- **Portal del paciente/responsable** — vista de solo lectura de odontograma, tratamientos y
  presupuestos (propios o de dependientes) y creación de citas.

## 📅 Google Calendar (opcional)

Las citas funcionan sin configurar nada. Para que **se creen automáticamente** en el Google Calendar
del doctor:

1. En [Google Cloud Console](https://console.cloud.google.com/) crea un proyecto y habilita
   **Google Calendar API**.
2. Crea credenciales **OAuth 2.0** (tipo *Aplicación web*) y agrega el URI de redirección autorizado:
   `http://localhost:8000/api/calendar/google/callback`
3. Copia el *Client ID* y *Client Secret* a las variables `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`
   (en `docker-compose.yml` o el `.env` del backend) y reinicia.
4. En la app: **Ajustes → Google Calendar → Conectar**. Cada doctor conecta su propia cuenta.

---

## 🔐 Roles y permisos

Los roles son **dinámicos**: desde el panel puedes crear roles nuevos y marcar/desmarcar sus
permisos (menús). Permisos disponibles:

`dashboard.view`, `users.view`, `users.create`, `users.edit`, `users.block`,
`users.change_password`, `roles.view`, `roles.manage`, `permissions.view`,
`permissions.manage`, `audit.view`, `profile.edit`.

**Multi-tenant:** el Admin del Sistema ve y administra todos los tenants. Un Dueño/Auditor
solo ve los usuarios de **su propia entidad**.

---

## 📡 Endpoints principales

```
# Público
GET  /api/health
GET  /api/public/tenants

# Autenticación (con rate limiting)
POST /api/auth/login
POST /api/auth/register
POST /api/auth/forgot-password
POST /api/auth/reset-password
GET  /api/auth/me                 (token)
POST /api/auth/change-password    (token)
POST /api/auth/logout             (token)

# Admin (token + permiso)
GET/POST/PATCH        /api/admin/users ...
POST /api/admin/users/{id}/change-password
POST /api/admin/users/{id}/toggle-block
GET/POST/PATCH/DELETE /api/admin/roles ...
GET  /api/admin/permissions
GET  /api/admin/tenants
GET  /api/admin/audit-logs
```

---

## ✉️ Correo (recuperación de contraseña)

Por defecto `MAIL_MAILER=log`: el correo (con el enlace de reset) se escribe en
`backend/storage/logs/laravel.log`, útil para probar sin credenciales.

Para envío real con **Mailtrap** (gratis), edita las variables en `docker-compose.yml`
(servicio `backend`) o en el `.env`:

```env
MAIL_MAILER=smtp
MAIL_HOST=sandbox.smtp.mailtrap.io
MAIL_PORT=2525
MAIL_USERNAME=tu_usuario
MAIL_PASSWORD=tu_password
```

---

## 🧑‍💻 Desarrollo sin Docker

**Backend** (necesita PHP 8.3 + extensión `pdo_pgsql` + PostgreSQL):
```bash
cd backend
cp .env.example .env
composer install
php artisan key:generate
php artisan migrate --seed
php artisan serve --port=8000
```

**Frontend** (usa **pnpm**):
```bash
cd frontend
pnpm install
pnpm dev            # http://localhost:5173
```

---

## ☁️ Despliegue

- **Backend → Render:** el archivo `render.yaml` define el web service (Docker) + una base
  PostgreSQL gestionada. Configura `APP_URL`, `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS` y las
  variables `MAIL_*` en el panel.
- **Frontend → Vercel:** framework Vite, `frontend/vercel.json` incluye los rewrites de SPA.
  Define `VITE_API_URL=https://tu-api.onrender.com/api`.

---

## 🔒 Seguridad implementada

- Contraseñas con **bcrypt**; validación de fuerza (8+, mayúscula, número).
- **Tokens Sanctum** (Bearer) con expiración; se invalidan al cambiar/restablecer contraseña.
- Tokens de reset **hasheados en BD**, de **un solo uso** y con expiración de 1 hora.
- **Rate limiting** en endpoints de auth (anti fuerza bruta).
- Mensajes **genéricos** en login/forgot (no revelan si el correo existe).
- **CORS** restringido por lista de orígenes; autorización por permiso + aislamiento por tenant.
- Bitácora de **auditoría** de acciones sensibles.
