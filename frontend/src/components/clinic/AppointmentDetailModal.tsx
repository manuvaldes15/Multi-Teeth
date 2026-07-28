import { useEffect, useState } from 'react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { Input, Select } from '../ui/Field'
import { Badge } from '../ui/misc'
import { api, apiError } from '../../lib/api'
import { toast } from '../ui/toast'
import type { Appointment, Treatment } from '../../lib/clinicalTypes'
import { money, APPOINTMENT_STATUS_LABEL } from '../../lib/clinicalTypes'

interface Props {
  appointmentId: string | null
  open: boolean
  onClose: () => void
  onChanged: () => void
  canManage: boolean
}

const fmt = (iso: string) => new Date(iso).toLocaleString('es-SV', { dateStyle: 'medium', timeStyle: 'short' })

export function AppointmentDetailModal({ appointmentId, open, onClose, onChanged, canManage }: Props) {
  const [appt, setAppt] = useState<Appointment | null>(null)
  const [catalog, setCatalog] = useState<Treatment[]>([])
  const [pick, setPick] = useState('')
  const [tooth, setTooth] = useState('')

  const load = async () => {
    if (!appointmentId) return
    try { const { data } = await api.get(`/clinic/appointments/${appointmentId}`); setAppt(data.data) }
    catch (err) { toast.error(apiError(err)) }
  }

  useEffect(() => { if (open && appointmentId) { void load(); setPick(''); setTooth('') } }, [open, appointmentId])
  useEffect(() => { if (open) api.get('/clinic/treatments?active_only=1').then(({ data }) => setCatalog(data.data)).catch(() => {}) }, [open])

  const addTx = async () => {
    if (!pick || !appt) return
    try {
      const { data } = await api.post(`/clinic/appointments/${appt.id}/treatments`, { treatment_id: pick, tooth_number: tooth || null })
      setAppt(data.data); setPick(''); setTooth(''); onChanged()
    } catch (err) { toast.error(apiError(err)) }
  }
  const removeTx = async (ptId: string) => {
    if (!appt) return
    try { const { data } = await api.delete(`/clinic/appointments/${appt.id}/treatments/${ptId}`); setAppt(data.data); onChanged() }
    catch (err) { toast.error(apiError(err)) }
  }
  const changeStatus = async (status: string) => {
    if (!appt) return
    try { const { data } = await api.patch(`/clinic/appointments/${appt.id}`, { status }); setAppt({ ...appt, status: data.data.status }); onChanged() }
    catch (err) { toast.error(apiError(err)) }
  }

  return (
    <Modal open={open} onClose={onClose} title="Detalle de la cita" footer={
      canManage && appt ? (
        <Select id="st" value={appt.status} onChange={(e) => changeStatus(e.target.value)} className="!w-48">
          {Object.entries(APPOINTMENT_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      ) : undefined
    }>
      {!appt ? <p className="py-8 text-center text-sm text-zinc-400">Cargando…</p> : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold">{appt.patient}</p>
              <p className="text-xs text-zinc-400">{appt.doctor ?? 'Sin doctor'} · {appt.reason || 'Sin motivo'}</p>
            </div>
            <Badge tone="indigo">{APPOINTMENT_STATUS_LABEL[appt.status]}</Badge>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl border border-zinc-100 p-3 dark:border-zinc-800">
              <p className="text-xs text-zinc-400">Inicia</p><p className="font-medium">{fmt(appt.starts_at)}</p>
            </div>
            <div className="rounded-xl border border-zinc-100 p-3 dark:border-zinc-800">
              <p className="text-xs text-zinc-400">Termina</p><p className="font-medium">{fmt(appt.ends_at)}</p>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">Tratamientos de la cita</p>
            {(appt.treatments ?? []).length === 0 ? (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">Sin tratamientos aún.</p>
            ) : (
              <div className="space-y-1.5">
                {appt.treatments!.map((t) => (
                  <div key={t.id} className="flex items-center gap-2 rounded-lg border border-zinc-100 px-2.5 py-1.5 text-sm dark:border-zinc-800">
                    <span className="min-w-0 flex-1 truncate">{t.name}{t.tooth_number ? ` · diente ${t.tooth_number}` : ''}</span>
                    <span className="tabular-nums text-zinc-500">{money(t.price)}</span>
                    <span className="text-xs text-zinc-400">{t.duration_minutes}m</span>
                    {canManage && <button onClick={() => removeTx(t.id)} className="text-red-500">✕</button>}
                  </div>
                ))}
              </div>
            )}
            {canManage && (
              <div className="mt-2 flex gap-2">
                <Select id="tx" value={pick} onChange={(e) => setPick(e.target.value)}>
                  <option value="">Agregar tratamiento…</option>
                  {catalog.map((t) => <option key={t.id} value={t.id}>{t.name} ({money(t.default_price)} · {t.duration_minutes}m)</option>)}
                </Select>
                <Input id="th" placeholder="Diente" value={tooth} onChange={(e) => setTooth(e.target.value)} className="!w-24" />
                <Button size="sm" onClick={addTx}>Añadir</Button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between rounded-xl bg-accent-soft px-4 py-3 text-sm dark:bg-accent/15">
            <span className="text-zinc-600 dark:text-zinc-300">Costo de la cita</span>
            <span className="text-lg font-semibold">{money(appt.estimated_cost)}</span>
          </div>
        </div>
      )}
    </Modal>
  )
}
