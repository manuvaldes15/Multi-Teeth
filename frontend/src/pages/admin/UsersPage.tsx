import { useEffect, useState, useCallback } from 'react'
import { Card, Badge, PageLoader } from '../../components/ui/misc'
import { Button } from '../../components/ui/Button'
import { Input, Select } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { api, apiError } from '../../lib/api'
import { toast } from '../../components/ui/toast'
import { useAuthStore } from '../../stores/authStore'
import type { User, Role, Tenant } from '../../lib/types'

const emptyForm = {
  first_name: '', last_name: '', email: '', password: '',
  sex: '', dui: '', phone: '', tenant_id: '', role_id: '', status: 'active',
}

export function UsersPage() {
  const { user: me, hasPermission } = useAuthStore()
  const [users, setUsers] = useState<User[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState({ search: '', status: '', role_id: '' })

  // Modal de crear/editar
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<User | null>(null)
  const [form, setForm] = useState({ ...emptyForm })
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  // Modal de contraseña
  const [pwUser, setPwUser] = useState<User | null>(null)
  const [pwValue, setPwValue] = useState('')
  const [pwSaving, setPwSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (filters.search) params.set('search', filters.search)
      if (filters.status) params.set('status', filters.status)
      if (filters.role_id) params.set('role_id', filters.role_id)
      params.set('per_page', '50')
      const { data } = await api.get(`/admin/users?${params.toString()}`)
      setUsers(data.data.data)
    } catch (err) {
      toast.error(apiError(err))
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    api.get('/admin/roles').then(({ data }) => setRoles(data.data)).catch(() => {})
    api.get('/admin/tenants').then(({ data }) => setTenants(data.data)).catch(() => {})
  }, [])

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const openCreate = () => {
    setEditing(null)
    setForm({ ...emptyForm, tenant_id: me?.is_system_admin ? '' : me?.tenant_id ?? '' })
    setFormError('')
    setModalOpen(true)
  }

  const openEdit = (u: User) => {
    setEditing(u)
    setForm({
      first_name: u.first_name, last_name: u.last_name, email: u.email, password: '',
      sex: u.sex ?? '', dui: u.dui ?? '', phone: u.phone ?? '',
      tenant_id: u.tenant_id ?? '', role_id: u.roles?.[0]?.id ?? '', status: u.status,
    })
    setFormError('')
    setModalOpen(true)
  }

  const save = async () => {
    setSaving(true)
    setFormError('')
    try {
      if (editing) {
        const payload: Record<string, string> = {
          first_name: form.first_name, last_name: form.last_name, email: form.email,
          sex: form.sex, dui: form.dui, phone: form.phone, status: form.status,
        }
        if (form.role_id) payload.role_id = form.role_id
        if (me?.is_system_admin && form.tenant_id) payload.tenant_id = form.tenant_id
        await api.patch(`/admin/users/${editing.id}`, payload)
        toast.success('Usuario actualizado.')
      } else {
        await api.post('/admin/users', form)
        toast.success('Usuario creado.')
      }
      setModalOpen(false)
      void load()
    } catch (err) {
      setFormError(apiError(err))
    } finally {
      setSaving(false)
    }
  }

  const toggleBlock = async (u: User) => {
    try {
      await api.post(`/admin/users/${u.id}/toggle-block`)
      toast.success(u.status === 'blocked' ? 'Usuario desbloqueado.' : 'Usuario bloqueado.')
      void load()
    } catch (err) {
      toast.error(apiError(err))
    }
  }

  const savePassword = async () => {
    if (!pwUser) return
    setPwSaving(true)
    try {
      await api.post(`/admin/users/${pwUser.id}/change-password`, { password: pwValue })
      toast.success('Contraseña actualizada.')
      setPwUser(null)
      setPwValue('')
    } catch (err) {
      toast.error(apiError(err))
    } finally {
      setPwSaving(false)
    }
  }

  const canEdit = hasPermission('users.edit')
  const canBlock = hasPermission('users.block')
  const canPw = hasPermission('users.change_password')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Usuarios</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Administra las cuentas de tu organización.</p>
        </div>
        {hasPermission('users.create') && <Button onClick={openCreate}>+ Nuevo usuario</Button>}
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Input id="search" placeholder="Buscar por nombre, correo o DUI…" value={filters.search} onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))} />
          <Select id="status" value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
            <option value="">Todos los estados</option>
            <option value="active">Activo</option>
            <option value="inactive">Inactivo</option>
            <option value="blocked">Bloqueado</option>
          </Select>
          <Select id="role" value={filters.role_id} onChange={(e) => setFilters((f) => ({ ...f, role_id: e.target.value }))}>
            <option value="">Todos los roles</option>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <PageLoader />
        ) : users.length === 0 ? (
          <div className="py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">No hay usuarios que coincidan.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 text-left text-xs uppercase tracking-wide text-zinc-400 dark:border-zinc-800">
                  <th className="px-5 py-3 font-medium">Usuario</th>
                  <th className="px-5 py-3 font-medium">Rol</th>
                  <th className="px-5 py-3 font-medium">Entidad</th>
                  <th className="px-5 py-3 font-medium">Estado</th>
                  <th className="px-5 py-3 font-medium text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-zinc-50 last:border-0 hover:bg-zinc-50/60 dark:border-zinc-800/60 dark:hover:bg-zinc-800/30">
                    <td className="px-5 py-3">
                      <div className="font-medium text-zinc-800 dark:text-zinc-100">{u.full_name}</div>
                      <div className="text-xs text-zinc-400">{u.email}</div>
                    </td>
                    <td className="px-5 py-3">
                      {u.roles?.map((r) => <Badge key={r.id} tone="indigo">{r.name}</Badge>)}
                    </td>
                    <td className="px-5 py-3 text-zinc-600 dark:text-zinc-300">{u.tenant?.name ?? '—'}</td>
                    <td className="px-5 py-3">
                      <Badge tone={u.status === 'active' ? 'green' : u.status === 'blocked' ? 'red' : 'amber'}>{u.status}</Badge>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1">
                        {canEdit && <Button size="sm" variant="ghost" onClick={() => openEdit(u)}>Editar</Button>}
                        {canPw && <Button size="sm" variant="ghost" onClick={() => setPwUser(u)}>Contraseña</Button>}
                        {canBlock && u.id !== me?.id && (
                          <Button size="sm" variant="ghost" onClick={() => toggleBlock(u)} className={u.status === 'blocked' ? 'text-emerald-600' : 'text-red-600'}>
                            {u.status === 'blocked' ? 'Desbloquear' : 'Bloquear'}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Crear / editar */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar usuario' : 'Nuevo usuario'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button onClick={save} loading={saving}>{editing ? 'Guardar' : 'Crear'}</Button>
          </>
        }
      >
        <div className="space-y-4">
          {formError && <div className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">{formError}</div>}
          <div className="grid grid-cols-2 gap-3">
            <Input id="fn" label="Nombre" value={form.first_name} onChange={(e) => set('first_name', e.target.value)} />
            <Input id="ln" label="Apellido" value={form.last_name} onChange={(e) => set('last_name', e.target.value)} />
          </div>
          <Input id="em" type="email" label="Correo" value={form.email} onChange={(e) => set('email', e.target.value)} />
          {!editing && <Input id="pw" type="password" label="Contraseña" placeholder="Mín. 8, mayúscula y número" value={form.password} onChange={(e) => set('password', e.target.value)} />}
          <div className="grid grid-cols-2 gap-3">
            <Select id="sex" label="Sexo" value={form.sex} onChange={(e) => set('sex', e.target.value)}>
              <option value="">—</option>
              <option value="M">Masculino</option>
              <option value="F">Femenino</option>
              <option value="O">Otro</option>
            </Select>
            <Input id="dui" label="DUI" value={form.dui} onChange={(e) => set('dui', e.target.value)} />
          </div>
          <Input id="ph" label="Teléfono" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Select id="rl" label="Rol" value={form.role_id} onChange={(e) => set('role_id', e.target.value)}>
              <option value="">Selecciona rol</option>
              {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </Select>
            <Select id="tn" label="Entidad" value={form.tenant_id} onChange={(e) => set('tenant_id', e.target.value)} disabled={!me?.is_system_admin && !!editing}>
              <option value="">Selecciona entidad</option>
              {tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          </div>
          {editing && (
            <Select id="st" label="Estado" value={form.status} onChange={(e) => set('status', e.target.value)}>
              <option value="active">Activo</option>
              <option value="inactive">Inactivo</option>
              <option value="blocked">Bloqueado</option>
            </Select>
          )}
        </div>
      </Modal>

      {/* Cambiar contraseña */}
      <Modal
        open={!!pwUser}
        onClose={() => setPwUser(null)}
        title={`Cambiar contraseña · ${pwUser?.first_name ?? ''}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPwUser(null)}>Cancelar</Button>
            <Button onClick={savePassword} loading={pwSaving}>Actualizar</Button>
          </>
        }
      >
        <Input id="newpw" type="password" label="Nueva contraseña" placeholder="Mín. 8, mayúscula y número" value={pwValue} onChange={(e) => setPwValue(e.target.value)} />
        <p className="mt-2 text-xs text-zinc-400">Útil cuando el correo de recuperación no está disponible.</p>
      </Modal>
    </div>
  )
}
