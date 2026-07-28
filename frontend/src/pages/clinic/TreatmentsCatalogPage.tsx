import { useEffect, useState } from 'react'
import { Card, Badge, PageLoader } from '../../components/ui/misc'
import { Button } from '../../components/ui/Button'
import { Input, Select } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { api, apiError } from '../../lib/api'
import { toast } from '../../components/ui/toast'
import type { Treatment } from '../../lib/clinicalTypes'
import { money } from '../../lib/clinicalTypes'

const empty = { name: '', description: '', type: 'specific', default_price: '', duration_minutes: '30' }

export function TreatmentsCatalogPage() {
  const [treatments, setTreatments] = useState<Treatment[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Treatment | null>(null)
  const [form, setForm] = useState({ ...empty })
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    try { const { data } = await api.get('/clinic/treatments'); setTreatments(data.data) }
    catch (err) { toast.error(apiError(err)) } finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])

  const openNew = () => { setEditing(null); setForm({ ...empty }); setOpen(true) }
  const openEdit = (t: Treatment) => {
    setEditing(t); setForm({ name: t.name, description: t.description ?? '', type: t.type, default_price: String(t.default_price), duration_minutes: String(t.duration_minutes) }); setOpen(true)
  }
  const save = async () => {
    setSaving(true)
    try {
      const payload = { ...form, default_price: Number(form.default_price || 0), duration_minutes: Number(form.duration_minutes || 30) }
      if (editing) await api.patch(`/clinic/treatments/${editing.id}`, payload)
      else await api.post('/clinic/treatments', payload)
      toast.success('Guardado.'); setOpen(false); void load()
    } catch (err) { toast.error(apiError(err)) } finally { setSaving(false) }
  }
  const remove = async (t: Treatment) => {
    if (!confirm(`¿Eliminar "${t.name}"?`)) return
    try { await api.delete(`/clinic/treatments/${t.id}`); void load() } catch (err) { toast.error(apiError(err)) }
  }

  if (loading) return <PageLoader />

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Catálogo de tratamientos</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Tratamientos y precios de tu clínica.</p>
        </div>
        <Button onClick={openNew}>+ Nuevo tratamiento</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {treatments.map((t) => (
          <Card key={t.id} className="flex flex-col p-5">
            <div className="mb-1 flex items-center justify-between">
              <h3 className="font-semibold">{t.name}</h3>
              <Badge tone={t.type === 'general' ? 'indigo' : 'zinc'}>{t.type === 'general' ? 'General' : 'Específico'}</Badge>
            </div>
            {t.description && <p className="mb-3 text-xs text-zinc-500 dark:text-zinc-400">{t.description}</p>}
            <div className="mt-auto flex items-center justify-between border-t border-zinc-100 pt-3 dark:border-zinc-800">
              <span className="text-lg font-semibold tabular-nums">{money(t.default_price)} <span className="text-xs font-normal text-zinc-400">· {t.duration_minutes} min</span></span>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => openEdit(t)}>Editar</Button>
                <Button size="sm" variant="ghost" className="text-red-600" onClick={() => remove(t)}>Eliminar</Button>
              </div>
            </div>
          </Card>
        ))}
        {treatments.length === 0 && <Card className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400 sm:col-span-2 lg:col-span-3">Sin tratamientos. Crea el primero.</Card>}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Editar tratamiento' : 'Nuevo tratamiento'} footer={<>
        <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
        <Button onClick={save} loading={saving}>Guardar</Button>
      </>}>
        <div className="space-y-4">
          <Input id="n" label="Nombre" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          <Input id="d" label="Descripción" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          <Select id="t" label="Tipo" value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
            <option value="specific">Específico (un diente)</option>
            <option value="general">General (toda la boca)</option>
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input id="p" type="number" label="Precio $" value={form.default_price} onChange={(e) => setForm((f) => ({ ...f, default_price: e.target.value }))} />
            <Input id="dur" type="number" label="Duración (min)" value={form.duration_minutes} onChange={(e) => setForm((f) => ({ ...f, duration_minutes: e.target.value }))} />
          </div>
        </div>
      </Modal>
    </div>
  )
}
