# 🦷 Flujo del Sistema — Clínica Dental Multi-Tenant

Documento guía del funcionamiento del sistema, paso a paso. El sistema combina un **núcleo de
autenticación multi-tenant** (usuarios, roles y permisos dinámicos) con un **módulo clínico dental**
(pacientes, odontograma, tratamientos, presupuestos y citas con Google Calendar).

---

## 1. Arquitectura en una imagen

```
┌──────────────┐      HTTPS/JSON      ┌──────────────┐        ┌──────────────┐
│  Frontend    │  ───────────────►    │   Backend    │ ─────► │  PostgreSQL  │
│  React + Vite│  ◄───────────────    │  Laravel API │        │              │
│  (puerto 3000)│   token Bearer      │ (puerto 8000)│        │ (puerto 5432)│
└──────────────┘                      └──────┬───────┘        └──────────────┘
                                             │ OAuth
                                             ▼
                                     ┌────────────────┐
                                     │ Google Calendar│
                                     └────────────────┘
```

- **Multi-tenant:** cada **Clínica** es un *tenant*. Los datos de una clínica están aislados de las demás.
- **Autenticación:** tokens Bearer (Laravel Sanctum). El token se guarda en el navegador y viaja en
  cada petición.
- **Todo corre en Docker:** `docker compose up --build` levanta los 3 servicios.

---

## 2. Estado inicial (base limpia)

Al iniciar, la base queda con **un solo usuario** y lo mínimo para funcionar:

| Elemento | Detalle |
|---|---|
| **Único usuario** | `manuel.valdes@catolica.edu.sv` — **Administrador del Sistema** |
| **Contraseña** | `SecurePass123!` *(cámbiala en Mi perfil → Cambiar contraseña)* |
| Clínica base | "Clínica Principal" (para poder registrar pacientes) |
| Catálogos listos | Condiciones del odontograma (con colores), superficies, estados y enfermedades base |
| Datos clínicos | **Ninguno** (sin pacientes, tratamientos, citas: empiezas de cero) |

> El **Administrador** puede hacer todo y ver todas las clínicas. Desde su cuenta se construye el
> resto del sistema (usuarios, pacientes, etc.).

---

## 3. Roles y qué puede hacer cada uno

| Rol | Para quién | Puede |
|-----|-----------|-------|
| **Administrador** | Dueño del sistema | TODO, en todas las clínicas: usuarios, roles, permisos, pacientes, odontograma, tratamientos, presupuestos, citas, auditoría |
| **Doctor Dueño** (`owner`) | Dueño de una clínica | Su personal y **todos los pacientes de su clínica**; roles de solo lectura; todo el módulo clínico |
| **Doctor** (`doctor`) | Odontólogo asociado | Atiende pacientes: odontograma, tratamientos, presupuestos, citas |
| **Auditor** | Supervisión | **Solo lectura** de pacientes, presupuestos, citas y auditoría |
| **Paciente / Responsable** (`end_user`) | Portal | Ve **su** odontograma/tratamientos/presupuestos (o de sus dependientes) y **agenda citas** |
| **Invitado** | Público | Página pública de solo lectura |

Los permisos son **dinámicos**: en *Roles y permisos* se pueden crear roles nuevos y marcar/desmarcar
qué menús/acciones tiene cada uno.

---

## 4. FLUJO A — Autenticación

### A.1 Iniciar sesión
1. Abrir `http://localhost:3000` → botón **Iniciar sesión**.
2. Ingresar correo y contraseña → **Iniciar sesión**.
3. El backend valida y devuelve un **token**; la app carga el dashboard según tus permisos.

### A.2 Registrarse (autoservicio)
1. En la pantalla de login → **Regístrate**.
2. Elegir la **entidad/clínica**, nombre, correo y contraseña (mín. 8, mayúscula y número).
3. Se crea con rol **Paciente / Responsable** y entra directo.

### A.3 Recuperar contraseña (por correo)
1. Login → **¿Olvidaste tu contraseña?** → escribe tu correo → **Enviar enlace**.
2. Llega un correo con un enlace válido **1 hora** (en desarrollo se registra en el log del backend).
3. El enlace abre **Nueva contraseña** → defines una nueva → inicias sesión.
   - El enlace es de **un solo uso**.

### A.4 Cambiar contraseña (ya autenticado)
- **Mi perfil → Cambiar contraseña** (pide la actual).
- El **admin** también puede cambiar la contraseña de cualquier usuario desde **Usuarios** (útil si el
  correo no está configurado).

---

## 5. FLUJO B — Administración (como Admin)

### B.1 Crear usuarios del personal
1. Menú **Usuarios → + Nuevo usuario**.
2. Datos de persona (nombre, apellido, sexo, DUI, teléfono, correo), **rol** y **clínica (dueño)**.
3. Guardar. Desde aquí también se puede **bloquear/desbloquear** y **cambiar contraseña**.

> Ejemplo: crea un **Doctor Dueño** y varios **Doctores** y **Auditores** para tu clínica.

### B.2 Crear/editar roles y permisos
1. Menú **Roles y permisos → + Nuevo rol**.
2. Nombre + marca los **permisos** (menús/acciones) que tendrá.
3. Los roles del sistema no se borran, pero sí se les pueden reasignar permisos.

---

## 6. FLUJO C — Atención clínica (Admin / Doctor Dueño / Doctor)

Este es el flujo central de la clínica, de principio a fin.

### C.1 Registrar un paciente
1. Menú **Pacientes → + Nuevo paciente**.
2. Nombre, apellido, DUI, **fecha de nacimiento** (define la dentición automáticamente),
   sexo, teléfono, **doctor responsable**.
3. Al abrir la ficha puedes:
   - Subir **foto** del paciente.
   - **Datos:** editar y sobrescribir la **dentición** (permanente / temporal / mixta).
   - **Contactos:** responsables informativos (madre, padre, tutor…).
   - **Responsables:** vincular una **cuenta de portal** (para que la mamá, por ej., entre y vea al paciente).
   - **Anexos:** subir radiografías y fotos de progreso (se pueden asociar a un diente).

### C.2 Odontograma (examen visual)
1. En la ficha del paciente → botón **🦷 Odontograma**.
2. Se dibuja la boca en notación **FDI** (32 dientes adulto / 20 niño), con la **leyenda de colores**.
3. **Clic en un diente** → panel lateral con su nombre, condiciones y tratamientos.
4. **Agregar condición:** elegir del catálogo (Caries, Obturado, Corona…), la **superficie**
   (mesial/distal/oclusal/…) y el **estado** (bueno/malo) si aplica. → El diente se **colorea** con
   el color de la condición.
5. **Cuadro médico:** más abajo se asignan **enfermedades** del catálogo al paciente.

### C.3 Tratamientos e historial
1. En la ficha → pestaña **Tratamientos** (o desde el odontograma, en el panel del diente).
2. Asignar tratamiento (del **catálogo** con precio, o personalizado), a un diente o general.
3. Cambiar su **estado**: *Planeado → En curso → Realizado* (esto construye el **historial**).
   - El catálogo de tratamientos se administra en el menú **Tratamientos**.

### C.4 Presupuestos
1. Ficha del paciente → pestaña **Presupuestos → + Nuevo presupuesto**.
2. Agregar **ítems** (descripción, diente, cantidad, precio unitario). El **total** se calcula solo.
3. Cambiar estado: *Borrador → Aprobado / Rechazado / Completado*.

### C.5 Agendar una cita
1. Menú **Citas → + Nueva cita** (o el paciente/responsable desde su portal).
2. Elegir **paciente**, **doctor**, **fecha** y **hora** de inicio/fin, y el motivo.
3. Se guarda con estado *Agendada*. Aparece en la **agenda** y en el **Dashboard** (citas de hoy).
4. Si el **doctor tiene Google Calendar conectado**, el evento se crea **automáticamente** en su
   calendario (se marca con "✓ Calendar").

---

## 7. FLUJO D — Portal del Paciente / Responsable

Para usuarios con rol **Paciente / Responsable** (p. ej. una madre que gestiona a sus hijos).

1. Inicia sesión → menú **Mi salud dental**.
2. Ve las **fichas a las que tiene acceso**: la suya (si es paciente) y sus **dependientes**.
3. Al abrir una ficha, en pestañas:
   - **Odontograma** (solo lectura, con la leyenda de colores).
   - **Tratamientos** con sus precios y estado.
   - **Presupuestos** con el total.
   - **Citas:** ver y **solicitar una nueva cita**.
4. Un responsable **solo** puede ver/gestionar a sus dependientes (aislamiento verificado).

> Para habilitar esto: el doctor crea el paciente y, en la pestaña **Familia y acceso** de la ficha,
> le crea/vincula una **cuenta** (ver el flujo de familia abajo).

---

## 7B. FLUJO F — Familia (padre e hijos)

Caso típico: un **padre** es paciente y también gestiona a sus **hijos** (también pacientes). Los niños
no necesitan correo; se les puede dar una cuenta después, cuando crezcan y se vuelvan independientes.

Todo se hace desde la ficha del paciente → pestaña **Familia y acceso**:

1. **Crear el paciente padre** (Pacientes → + Nuevo paciente).
2. **Darle cuenta de acceso**: en *Familia y acceso → Cuenta de acceso*, escribe su correo (la
   contraseña es opcional; si la dejas vacía, el sistema genera una temporal para compartirle).
   Ahora el padre es un **usuario** que puede entrar al portal.
3. **Agregar hijos**: en *Familia y acceso → Hijos / dependientes → Agregar hijo*, registra al niño
   (nombre, fecha de nacimiento…). Se crea como **paciente** y queda **vinculado automáticamente** a la
   cuenta del padre (su dentición se calcula por la edad).
4. **Resultado**: cuando el padre inicia sesión (**Mi salud dental**), ve **su propia ficha y la de
   sus hijos**, y puede agendarles citas y ver sus tratamientos/presupuestos.
5. **Independizar a un hijo** (cuando crece): abre la ficha del hijo → *Familia y acceso → Cuenta de
   acceso* → dale su propio correo. Desde entonces el hijo entra con su cuenta y gestiona sus citas.

> "Otros responsables con acceso" permite vincular **otra cuenta ya existente** (p. ej. el otro tutor)
> para que también gestione al mismo paciente.

---

## 8. FLUJO E — Conectar Google Calendar (por doctor)

1. Menú **Ajustes → Google Calendar → Conectar**.
2. Google pide autorización (consentimiento) → aceptas con tu cuenta.
3. Vuelves a la app con el estado **Conectado**.
4. Desde ese momento, **las citas donde ese doctor es responsable** se crean/actualizan/borran en su
   Google Calendar automáticamente.

Configuración del servidor (una sola vez), documentada en el `README.md`:
- Proyecto en Google Cloud + **Google Calendar API** habilitada.
- Credenciales OAuth con URI de redirección `http://localhost:8000/api/calendar/google/callback`.
- Variables `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` en el backend.
- Sin configurar, las citas funcionan igual (solo no se sincronizan).

---

## 9. Mapa de módulos ↔ menús ↔ permiso

| Menú (frontend) | Permiso requerido | Módulo backend |
|---|---|---|
| Dashboard | `dashboard.view` | Resumen + citas de hoy |
| Mi salud dental (portal) | `portal.view` | `/api/portal/*` |
| Pacientes | `patients.view` | `/api/clinic/patients` |
| Odontograma | `odontogram.view` / `odontogram.edit` | `/api/clinic/.../odontogram` |
| Citas | `appointments.view` / `create` / `manage` | `/api/clinic/appointments` |
| Tratamientos (catálogo) | `treatments.manage` | `/api/clinic/treatments` |
| Presupuestos (en ficha) | `budgets.view` / `manage` | `/api/clinic/.../budgets` |
| Usuarios | `users.view` … | `/api/admin/users` |
| Roles y permisos | `roles.view` / `roles.manage` | `/api/admin/roles` |
| Auditoría | `audit.view` | `/api/admin/audit-logs` |
| Ajustes (Google Calendar) | `calendar.connect` | `/api/clinic/calendar/*` |

---

## 10. Cómo levantar el sistema

```bash
docker compose up --build
```

| Servicio | URL |
|---|---|
| App | http://localhost:3000 |
| API | http://localhost:8000/api |
| Health | http://localhost:8000/api/health |

**Primer ingreso:** `manuel.valdes@catolica.edu.sv` / `SecurePass123!` → cambia la contraseña y empieza
a crear tu personal y tus pacientes.

---

## 11. Orden recomendado para empezar de cero

1. Inicia sesión como **Admin** y cambia tu contraseña.
2. (Opcional) Crea usuarios: **Doctores** y **Auditores** en *Usuarios*.
3. Crea tu catálogo en *Tratamientos* (nombres y precios).
4. Registra un **Paciente** y completa su ficha (foto, contactos).
5. Abre su **Odontograma**, marca condiciones y asigna tratamientos.
6. Genera un **Presupuesto**.
7. Agenda una **Cita** (conecta Google Calendar en *Ajustes* si quieres sincronizar).
8. Vincula una cuenta de **portal** en la pestaña *Responsables* para que el paciente/tutor entre.
