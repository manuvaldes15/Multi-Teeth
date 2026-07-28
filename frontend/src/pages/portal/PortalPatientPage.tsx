import { useEffect, useState, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Card, Badge, PageLoader } from '../../components/ui/misc'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { api, apiError } from '../../lib/api'
import { toast } from '../../components/ui/toast'
import { Odontogram, type ConditionCatalogItem } from '../../components/odontogram/Odontogram'
import type { AppliedCondition } from '../../components/odontogram/Tooth'
import { toothName } from '../../lib/odontogram'
import {
  money, TREATMENT_STATUS_LABEL, BUDGET_STATUS_LABEL, APPOINTMENT_STATUS_LABEL,
  type DentitionType, type PatientTreatment, type Budget, type Appointment,
} from '../../lib/clinicalTypes'
import { apptTone } from '../clinic/AppointmentsPage'

type Tab = 'odontograma' | 'tratamientos' | 'presupuestos' | 'citas'

export function PortalPatientPage() {
  const { id } = useParams<{ id: string }>()
  const [tab, setTab] = useState<Tab>('odontograma')
  const [loading, setLoading] = useState(true)
  const [patient, setPatient] = useState<{ full_name: string; dentition_type: DentitionType } | null>(null)
  const [teeth, setTeeth] = useState<Record<number, AppliedCondition[]>>({})
  const [conditions, setConditions] = useState<ConditionCatalogItem[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [treatments, setTreatments] = useState<PatientTreatment[]>([])
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [appts, setAppts] = useState<Appointment[]>([])

  const loadAppts = useCallback(async () => {
    const { data } = await api.get(`/portal/patients/${id}/appointments`)
    setAppts(data.data)
  }, [id])

  useEffect(() => {
    (async () => {
      try {
        const [odo, cat, tr, bu] = await Promise.all([
          api.get(`/portal/patients/${id}/odontogram`),
          api.get('/portal/odontogram-catalogs'),
          api.get(`/portal/patients/${id}/treatments`),
          api.get(`/portal/patients/${id}/budgets`),
        ])
        setPatient(odo.data.data.patient)
        const map: Record<number, AppliedCondition[]> = {}
        Object.entries(odo.data.data.teeth).forEach(([k, v]) => { map[Number(k)] = v as AppliedCondition[] })
        setTeeth(map)
        setConditions(cat.data.data.conditions)
        setTreatments(tr.data.data)
        setBudgets(bu.data.data)
        await loadAppts()
      } catch (err) {
        toast.error(apiError(err))
      } finally {
        setLoading(false)
      }
    })()
  }, [id, loadAppts])

  if (loading || !patient) return <PageLoader />

  const tabs: { key: Tab; label: string }[] = [
    { key: 'odontograma', label: 'Odontograma' },
    { key: 'tratamientos', label: 'Tratamientos' },
    { key: 'presupuestos', label: 'Presupuestos' },
    { key: 'citas', label: 'Citas' },
  ]
  const selConds = selected ? teeth[selected] ?? [] : []

  return (
    <div className="space-y-6">
      <div>
        <Link to="/app/portal" className="text-sm text-zinc-500 hover:text-accent dark:text-zinc-400">← Mis pacientes</Link>
        <h1 className="text-2xl font-semibold tracking-tight">{patient.full_name}</h1>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-zinc-200 dark:border-zinc-800">
        {tabs.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === t.key ? 'border-accent text-accent' : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'odontograma' && (
        <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
          <Odontogram dentition={patient.dentition_type} teeth={teeth} selected={selected} onSelect={setSelected} legend={conditions} />
          <Card className="p-5">
            {!selected ? (
              <p className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">Toca un diente para ver su estado.</p>
            ) : (
              <div>
                <p className="mb-1 text-sm font-semibold">{toothName(selected)}</p>
                <p className="mb-3 text-xs text-zinc-400">FDI {selected}</p>
                {selConds.length === 0 ? (
                  <p className="text-sm text-emerald-600">✓ Diente sano</p>
                ) : selConds.map((c) => (
                  <div key={c.id} className="mb-2 flex items-start gap-2 rounded-lg border border-zinc-100 p-2.5 dark:border-zinc-800">
                    <span className="mt-0.5 h-3.5 w-3.5 rounded" style={{ backgroundColor: c.condition.color }} />
                    <div>
                      <p className="text-sm font-medium">{c.condition.name}</p>
                      <p className="text-xs text-zinc-400">{[c.surface?.name, c.state?.name].filter(Boolean).join(' · ') || 'Diente completo'}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'tratamientos' && (
        <Card className="overflow-hidden">
          {treatments.length === 0 ? <div className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">Sin tratamientos.</div> : (
            <table className="w-full text-sm">
              <thead><tr className="border-b border-zinc-100 text-left text-xs uppercase text-zinc-400 dark:border-zinc-800">
                <th className="px-5 py-3 font-medium">Tratamiento</th><th className="px-5 py-3 font-medium">Diente</th>
                <th className="px-5 py-3 font-medium">Precio</th><th className="px-5 py-3 font-medium">Estado</th></tr></thead>
              <tbody>{treatments.map((t) => (
                <tr key={t.id} className="border-b border-zinc-50 dark:border-zinc-800/60">
                  <td className="px-5 py-3 font-medium">{t.name}</td>
                  <td className="px-5 py-3 text-zinc-500">{t.tooth_number ?? 'General'}</td>
                  <td className="px-5 py-3 tabular-nums">{money(t.price)}</td>
                  <td className="px-5 py-3"><Badge tone={t.status === 'done' ? 'green' : t.status === 'cancelled' ? 'red' : 'amber'}>{TREATMENT_STATUS_LABEL[t.status]}</Badge></td>
                </tr>))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {tab === 'presupuestos' && (
        <div className="space-y-4">
          {budgets.length === 0 ? <Card className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">Sin presupuestos.</Card> : budgets.map((b) => (
            <Card key={b.id} className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <p className="font-semibold">{b.title}</p>
                  <p className="text-xs text-zinc-400">{new Date(b.created_at).toLocaleDateString('es-SV')}</p>
                </div>
                <div className="text-right">
                  <Badge tone={b.status === 'approved' ? 'green' : b.status === 'rejected' ? 'red' : 'zinc'}>{BUDGET_STATUS_LABEL[b.status]}</Badge>
                  <p className="mt-1 text-lg font-semibold tabular-nums">{money(b.total)}</p>
                </div>
              </div>
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {b.items?.map((it) => (
                  <div key={it.id} className="flex items-center justify-between py-2 text-sm">
                    <span>{it.description}{it.tooth_number ? ` · diente ${it.tooth_number}` : ''}</span>
                    <span className="tabular-nums text-zinc-500">{money(it.subtotal)}</span>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'citas' && <PortalAppointments patientId={id!} appts={appts} onChanged={loadAppts} />}
    </div>
  )
}

function PortalAppointments({ patientId, appts, onChanged }: { patientId: string; appts: Appointment[]; onChanged: () => void }) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ date: '', start: '09:00', end: '09:30', reason: '' })
  const [saving, setSaving] = useState(false)
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const create = async () => {
    if (!form.date) return toast.error('Elige una fecha.')
    setSaving(true)
    try {
      await api.post('/clinic/appointments', {
        patient_id: patientId,
        starts_at: `${form.date}T${form.start}:00`,
        ends_at: `${form.date}T${form.end}:00`,
        reason: form.reason || null,
      })
      toast.success('Cita solicitada.')
      setOpen(false); setForm({ date: '', start: '09:00', end: '09:30', reason: '' })
      onChanged()
    } catch (err) { toast.error(apiError(err)) } finally { setSaving(false) }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button size="sm" onClick={() => setOpen(true)}>+ Nueva cita</Button></div>
      {appts.length === 0 ? <Card className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">Sin citas.</Card> : (
        <div className="space-y-2">
          {appts.map((a) => (
            <Card key={a.id} className="flex items-center gap-4 p-4">
              <div className="w-28 text-sm">
                <p className="font-semibold">{new Date(a.starts_at).toLocaleDateString('es-SV', { day: '2-digit', month: 'short' })}</p>
                <p className="text-xs text-zinc-400 tabular-nums">{new Date(a.starts_at).toLocaleTimeString('es-SV', { hour: '2-digit', minute: '2-digit' })}</p>
              </div>
              <p className="min-w-0 flex-1 truncate text-sm">{a.reason || 'Consulta'}</p>
              <Badge tone={apptTone[a.status]}>{APPOINTMENT_STATUS_LABEL[a.status]}</Badge>
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Solicitar cita" footer={<>
        <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
        <Button onClick={create} loading={saving}>Solicitar</Button>
      </>}>
        <div className="space-y-4">
          <Input id="d" type="date" label="Fecha" value={form.date} onChange={(e) => set('date', e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Input id="s" type="time" label="Desde" value={form.start} onChange={(e) => set('start', e.target.value)} />
            <Input id="e" type="time" label="Hasta" value={form.end} onChange={(e) => set('end', e.target.value)} />
          </div>
          <Input id="r" label="Motivo" value={form.reason} onChange={(e) => set('reason', e.target.value)} />
        </div>
      </Modal>
    </div>
  )
}
