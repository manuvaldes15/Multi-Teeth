import { useEffect, useState } from 'react'
import { Card, Badge, PageLoader } from '../../components/ui/misc'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { api, apiError } from '../../lib/api'
import { toast } from '../../components/ui/toast'
import { useAuthStore } from '../../stores/authStore'
import type { Role, Permission } from '../../lib/types'

export function RolesPage() {
  const { hasPermission } = useAuthStore()
  const canManage = hasPermission('roles.manage')

  const [roles, setRoles] = useState<Role[]>([])
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [loading, setLoading] = useState(true)

  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Role | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const [r, p] = await Promise.all([api.get('/admin/roles'), api.get('/admin/permissions')])
      setRoles(r.data.data)
      setPermissions(p.data.data)
    } catch (err) {
      toast.error(apiError(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  // Mapa id->slug para traducir permisos (roles traen slugs; el form usa ids).
  const slugToId = new Map(permissions.map((p) => [p.slug, p.id]))

  const openCreate = () => {
    setEditing(null)
    setName('')
    setDescription('')
    setSelected(new Set())
    setError('')
    setOpen(true)
  }

  const openEdit = (role: Role) => {
    setEditing(role)
    setName(role.name)
    setDescription(role.description ?? '')
    const ids = (role.permissions ?? []).map((slug) => slugToId.get(slug)).filter(Boolean) as string[]
    setSelected(new Set(ids))
    setError('')
    setOpen(true)
  }

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const save = async () => {
    setSaving(true)
    setError('')
    try {
      const permissionsPayload = Array.from(selected)
      if (editing) {
        const payload = editing.is_system
          ? { permissions: permissionsPayload }
          : { name, description, permissions: permissionsPayload }
        await api.patch(`/admin/roles/${editing.id}`, payload)
        toast.success('Rol actualizado.')
      } else {
        await api.post('/admin/roles', { name, description, permissions: permissionsPayload })
        toast.success('Rol creado.')
      }
      setOpen(false)
      void load()
    } catch (err) {
      setError(apiError(err))
    } finally {
      setSaving(false)
    }
  }

  const remove = async (role: Role) => {
    if (!confirm(`¿Eliminar el rol "${role.name}"?`)) return
    try {
      await api.delete(`/admin/roles/${role.id}`)
      toast.success('Rol eliminado.')
      void load()
    } catch (err) {
      toast.error(apiError(err))
    }
  }

  if (loading) return <PageLoader />

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Roles y permisos</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Define roles y las opciones (menús) que puede usar cada uno.</p>
        </div>
        {canManage && <Button onClick={openCreate}>+ Nuevo rol</Button>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {roles.map((role) => (
          <Card key={role.id} className="flex flex-col p-5">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-semibold">{role.name}</h3>
              {role.is_system && <Badge tone="zinc">sistema</Badge>}
            </div>
            <p className="mb-3 text-xs text-zinc-500 dark:text-zinc-400">{role.description || 'Sin descripción'}</p>
            <div className="mb-4 flex flex-wrap gap-1">
              {(role.permissions ?? []).slice(0, 6).map((p) => (
                <span key={p} className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[11px] text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">{p}</span>
              ))}
              {(role.permissions?.length ?? 0) > 6 && (
                <span className="text-[11px] text-zinc-400">+{(role.permissions?.length ?? 0) - 6}</span>
              )}
              {(role.permissions?.length ?? 0) === 0 && <span className="text-[11px] text-zinc-400">Sin permisos</span>}
            </div>
            <div className="mt-auto flex items-center justify-between border-t border-zinc-100 pt-3 dark:border-zinc-800">
              <span className="text-xs text-zinc-400">{role.users_count ?? 0} usuario(s)</span>
              {canManage && (
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" onClick={() => openEdit(role)}>{role.is_system ? 'Permisos' : 'Editar'}</Button>
                  {!role.is_system && <Button size="sm" variant="ghost" className="text-red-600" onClick={() => remove(role)}>Eliminar</Button>}
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? `Editar · ${editing.name}` : 'Nuevo rol'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={save} loading={saving}>Guardar</Button>
          </>
        }
      >
        <div className="space-y-4">
          {error && <div className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">{error}</div>}
          {!editing?.is_system && (
            <>
              <Input id="rname" label="Nombre del rol" value={name} onChange={(e) => setName(e.target.value)} />
              <Input id="rdesc" label="Descripción" value={description} onChange={(e) => setDescription(e.target.value)} />
            </>
          )}
          <div>
            <p className="field-label">Permisos / opciones</p>
            <div className="grid max-h-64 grid-cols-1 gap-1.5 overflow-y-auto rounded-xl border border-zinc-200 p-3 dark:border-zinc-700 sm:grid-cols-2">
              {permissions.map((p) => (
                <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800">
                  <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} className="h-4 w-4 rounded border-zinc-300 text-accent focus:ring-accent" />
                  <span className="text-zinc-700 dark:text-zinc-300">{p.name}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  )
}
