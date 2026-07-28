import { useEffect, useRef, useState } from 'react'
import { Card, Badge, PageLoader } from '../../components/ui/misc'
import { Button } from '../../components/ui/Button'
import { Input, Select } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { api, apiError } from '../../lib/api'
import { toast } from '../../components/ui/toast'
import { useAuthStore } from '../../stores/authStore'
import type { Clinic } from '../../lib/clinicalTypes'

const empty = { name: '', phone: '', email: '', address: '', status: 'active' }

export function ClinicsPage() {
  const { user, hydrate } = useAuthStore()
  const [clinics, setClinics] = useState<Clinic[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Clinic | null>(null)
  const [form, setForm] = useState({ ...empty })
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    try { const { data } = await api.get('/admin/clinics'); setClinics(data.data) }
    catch (err) { toast.error(apiError(err)) } finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))
  const openNew = () => { setEditing(null); setForm({ ...empty }); setOpen(true) }
  const openEdit = (c: Clinic) => {
    setEditing(c)
    setForm({ name: c.name, phone: c.phone ?? '', email: c.email ?? '', address: c.address ?? '', status: c.status })
    setOpen(true)
  }

  const save = async () => {
    setSaving(true)
    try {
      if (editing) await api.patch(`/admin/clinics/${editing.id}`, form)
      else await api.post('/admin/clinics', form)
      toast.success('Clínica guardada.')
      setOpen(false); void load()
    } catch (err) { toast.error(apiError(err)) } finally { setSaving(false) }
  }
  const remove = async (c: Clinic) => {
    if (!confirm(`¿Eliminar "${c.name}"?`)) return
    try { await api.delete(`/admin/clinics/${c.id}`); void load() } catch (err) { toast.error(apiError(err)) }
  }

  const uploadImage = async (c: Clinic, kind: 'logo' | 'banner', file: File) => {
    const fd = new FormData(); fd.append(kind, file)
    try {
      await api.post(`/admin/clinics/${c.id}/${kind}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      toast.success(`${kind === 'logo' ? 'Logo' : 'Banner'} actualizado.`)
      await load()
      // Si es mi propia clínica, refresco la sesión para ver el branding en el menú.
      if (c.id === user?.tenant_id) await hydrate()
    } catch (err) { toast.error(apiError(err)) }
  }

  if (loading) return <PageLoader />
  const isAdmin = user?.is_system_admin

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Clínicas</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Entidades del sistema y su identidad visual.</p>
        </div>
        {isAdmin && <Button onClick={openNew}>+ Nueva clínica</Button>}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {clinics.map((c) => (
          <Card key={c.id} className="overflow-hidden">
            {/* Banner */}
            <div className="relative h-28 bg-gradient-to-r from-accent/20 to-indigo-500/10">
              {c.banner_url && <img src={c.banner_url} alt="" className="h-full w-full object-cover" />}
              <BannerUpload onFile={(f) => uploadImage(c, 'banner', f)} />
            </div>
            <div className="flex items-start gap-4 p-5">
              {/* Logo */}
              <div className="relative -mt-10 shrink-0">
                <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-zinc-100 shadow-sm dark:border-zinc-900 dark:bg-zinc-800">
                  {c.logo_url
                    ? <img src={c.logo_url} alt={c.name} className="h-full w-full object-cover" />
                    : <span className="text-xl font-bold text-accent">{c.name[0]}</span>}
                </div>
                <LogoUpload onFile={(f) => uploadImage(c, 'logo', f)} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="truncate font-semibold">{c.name}</h3>
                  <Badge tone={c.status === 'active' ? 'green' : 'zinc'}>{c.status}</Badge>
                </div>
                <p className="text-xs text-zinc-400">{c.users_count ?? 0} usuario(s)</p>
                <p className="mt-1 truncate text-sm text-zinc-500 dark:text-zinc-400">{[c.phone, c.email].filter(Boolean).join(' · ') || 'Sin contacto'}</p>
                <div className="mt-3 flex gap-1">
                  <Button size="sm" variant="ghost" onClick={() => openEdit(c)}>Editar</Button>
                  {isAdmin && <Button size="sm" variant="ghost" className="text-red-600" onClick={() => remove(c)}>Eliminar</Button>}
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Editar clínica' : 'Nueva clínica'} footer={<>
        <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
        <Button onClick={save} loading={saving}>Guardar</Button>
      </>}>
        <div className="space-y-4">
          <Input id="n" label="Nombre" value={form.name} onChange={(e) => set('name', e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Input id="p" label="Teléfono" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
            <Input id="e" label="Correo" value={form.email} onChange={(e) => set('email', e.target.value)} />
          </div>
          <Input id="a" label="Dirección" value={form.address} onChange={(e) => set('address', e.target.value)} />
          {editing && isAdmin && (
            <Select id="s" label="Estado" value={form.status} onChange={(e) => set('status', e.target.value)}>
              <option value="active">Activa</option>
              <option value="inactive">Inactiva</option>
              <option value="suspended">Suspendida</option>
            </Select>
          )}
          {!editing && <p className="text-xs text-zinc-400">Podrás subir el logo y el banner después de crearla.</p>}
        </div>
      </Modal>
    </div>
  )
}

function LogoUpload({ onFile }: { onFile: (f: File) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <button onClick={() => ref.current?.click()} title="Cambiar logo"
        className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-accent text-xs text-white shadow hover:bg-accent-hover">✎</button>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
    </>
  )
}
function BannerUpload({ onFile }: { onFile: (f: File) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <button onClick={() => ref.current?.click()}
        className="absolute right-2 top-2 rounded-lg bg-black/40 px-2.5 py-1 text-xs text-white backdrop-blur hover:bg-black/60">Cambiar banner</button>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
    </>
  )
}
