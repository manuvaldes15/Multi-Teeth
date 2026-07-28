import { useEffect, useState, useCallback } from 'react'
import { Card, Badge, PageLoader } from '../../components/ui/misc'
import { Button } from '../../components/ui/Button'
import { Input, Select } from '../../components/ui/Field'
import { api, apiError } from '../../lib/api'
import { toast } from '../../components/ui/toast'
import type { PatientTreatment, Treatment, TreatmentStatus } from '../../lib/clinicalTypes'
import { TREATMENT_STATUS_LABEL, money } from '../../lib/clinicalTypes'

const statusTone: Record<TreatmentStatus, 'zinc' | 'amber' | 'green' | 'red' | 'indigo'> = {
  planned: 'amber', in_progress: 'indigo', done: 'green', cancelled: 'red',
}

export function PatientTreatmentsTab({ patientId, canManage }: { patientId: string; canManage: boolean }) {
  const [treatments, setTreatments] = useState<PatientTreatment[]>([])
  const [catalog, setCatalog] = useState<Treatment[]>([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ treatment_id: '', name: '', tooth_number: '', price: '', status: 'planned' })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get(`/clinic/patients/${patientId}/treatments`)
      setTreatments(data.data)
    } catch (err) { toast.error(apiError(err)) } finally { setLoading(false) }
  }, [patientId])

  useEffect(() => { void load() }, [load])
  useEffect(() => { api.get('/clinic/treatments?active_only=1').then(({ data }) => setCatalog(data.data)).catch(() => {}) }, [])

  const pickTreatment = (id: string) => {
    const t = catalog.find((c) => c.id === id)
    setForm((f) => ({ ...f, treatment_id: id, name: t?.name ?? '', price: t ? String(t.default_price) : f.price }))
  }

  const assign = async () => {
    if (!form.treatment_id && !form.name) return toast.error('Selecciona o escribe un tratamiento.')
    try {
      await api.post(`/clinic/patients/${patientId}/treatments`, {
        treatment_id: form.treatment_id || null,
        name: form.name || null,
        tooth_number: form.tooth_number || null,
        price: form.price || 0,
        status: form.status,
      })
      toast.success('Tratamiento asignado.')
      setForm({ treatment_id: '', name: '', tooth_number: '', price: '', status: 'planned' })
      void load()
    } catch (err) { toast.error(apiError(err)) }
  }

  const changeStatus = async (id: string, status: string) => {
    try { await api.patch(`/clinic/patients/${patientId}/treatments/${id}`, { status }); void load() } catch (err) { toast.error(apiError(err)) }
  }
  const remove = async (id: string) => {
    try { await api.delete(`/clinic/patients/${patientId}/treatments/${id}`); void load() } catch (err) { toast.error(apiError(err)) }
  }

  if (loading) return <PageLoader />

  const total = treatments.filter((t) => t.status !== 'cancelled').reduce((s, t) => s + Number(t.price), 0)

  return (
    <div className="space-y-4">
      {canManage && (
        <Card className="p-4">
          <p className="mb-3 text-sm font-semibold text-zinc-500 dark:text-zinc-400">Asignar tratamiento</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <Select id="tc" label="Del catálogo" value={form.treatment_id} onChange={(e) => pickTreatment(e.target.value)}>
                <option value="">— Personalizado —</option>
                {catalog.map((t) => <option key={t.id} value={t.id}>{t.name} ({money(t.default_price)})</option>)}
              </Select>
            </div>
            <Input id="tn" label="Nombre" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            <Input id="tt" label="Diente (FDI)" value={form.tooth_number} onChange={(e) => setForm((f) => ({ ...f, tooth_number: e.target.value }))} />
            <Input id="tp" label="Precio $" type="number" value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} />
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div className="w-40">
              <Select id="ts" label="Estado" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                {Object.entries(TREATMENT_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </div>
            <Button onClick={assign} size="sm">Asignar</Button>
          </div>
        </Card>
      )}

      {treatments.length === 0 ? (
        <Card className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">Sin tratamientos registrados.</Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 text-left text-xs uppercase tracking-wide text-zinc-400 dark:border-zinc-800">
                  <th className="px-5 py-3 font-medium">Tratamiento</th>
                  <th className="px-5 py-3 font-medium">Diente</th>
                  <th className="px-5 py-3 font-medium">Precio</th>
                  <th className="px-5 py-3 font-medium">Estado</th>
                  <th className="px-5 py-3 font-medium text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {treatments.map((t) => (
                  <tr key={t.id} className="border-b border-zinc-50 last:border-0 dark:border-zinc-800/60">
                    <td className="px-5 py-3">
                      <div className="font-medium text-zinc-800 dark:text-zinc-100">{t.name}</div>
                      {t.notes && <div className="text-xs text-zinc-400">{t.notes}</div>}
                    </td>
                    <td className="px-5 py-3 text-zinc-600 dark:text-zinc-300">{t.tooth_number ?? 'General'}</td>
                    <td className="px-5 py-3 tabular-nums">{money(t.price)}</td>
                    <td className="px-5 py-3">
                      {canManage ? (
                        <select value={t.status} onChange={(e) => changeStatus(t.id, e.target.value)} className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-900">
                          {Object.entries(TREATMENT_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select>
                      ) : <Badge tone={statusTone[t.status]}>{TREATMENT_STATUS_LABEL[t.status]}</Badge>}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {canManage && <button onClick={() => remove(t.id)} className="text-xs text-red-500 hover:underline">Eliminar</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-zinc-100 dark:border-zinc-800">
                  <td colSpan={2} className="px-5 py-3 text-right text-sm font-medium text-zinc-500 dark:text-zinc-400">Total (activo):</td>
                  <td className="px-5 py-3 font-semibold tabular-nums">{money(total)}</td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}
