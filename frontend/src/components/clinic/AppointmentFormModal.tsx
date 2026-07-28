import { useEffect, useState } from 'react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { Input, Select } from '../ui/Field'
import { api, apiError } from '../../lib/api'
import { toast } from '../ui/toast'
import type { Treatment, DirectoryUser, Patient } from '../../lib/clinicalTypes'
import { money } from '../../lib/clinicalTypes'

interface DraftTx { key: number; treatment_id: string; name: string; tooth_number: string; price: number; duration: number }

interface Props {
  open: boolean
  onClose: () => void
  onCreated: () => void
  fixedPatient?: { id: string; name: string } // si viene del odontograma
}

export function AppointmentFormModal({ open, onClose, onCreated, fixedPatient }: Props) {
  const [doctors, setDoctors] = useState<DirectoryUser[]>([])
  const [catalog, setCatalog] = useState<Treatment[]>([])
  const [saving, setSaving] = useState(false)

  // Paciente
  const [patient, setPatient] = useState<{ id: string; name: string } | null>(fixedPatient ?? null)
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<Patient[]>([])

  const [doctorId, setDoctorId] = useState('')
  const [date, setDate] = useState('')
  const [start, setStart] = useState('09:00')
  const [treatments, setTreatments] = useState<DraftTx[]>([])
  const [txPick, setTxPick] = useState('')

  useEffect(() => {
    if (!open) return
    setPatient(fixedPatient ?? null)
    setSearch(''); setResults([]); setDoctorId(''); setDate(''); setStart('09:00'); setTreatments([]); setTxPick('')
    api.get('/clinic/doctors').then(({ data }) => setDoctors(data.data)).catch(() => {})
    api.get('/clinic/treatments?active_only=1').then(({ data }) => setCatalog(data.data)).catch(() => {})
  }, [open, fixedPatient])

  const doSearch = async (q: string) => {
    setSearch(q)
    if (q.length < 2) return setResults([])
    try { const { data } = await api.get(`/clinic/patients?search=${encodeURIComponent(q)}&per_page=8`); setResults(data.data.data) }
    catch { /* ignore */ }
  }

  const addTx = (id: string) => {
    const t = catalog.find((c) => c.id === id)
    if (!t) return
    setTreatments((arr) => [...arr, {
      key: Date.now() + Math.random(), treatment_id: t.id, name: t.name,
      tooth_number: '', price: Number(t.default_price), duration: t.duration_minutes,
    }])
    setTxPick('')
  }
  const removeTx = (key: number) => setTreatments((arr) => arr.filter((t) => t.key !== key))
  const setToothTx = (key: number, v: string) => setTreatments((arr) => arr.map((t) => t.key === key ? { ...t, tooth_number: v } : t))

  const totalCost = treatments.reduce((s, t) => s + t.price, 0)
  const totalMin = treatments.reduce((s, t) => s + t.duration, 0) || 30
  const endTime = computeEnd(start, totalMin)

  const submit = async () => {
    if (!patient) return toast.error('Selecciona un paciente.')
    if (!date) return toast.error('Selecciona la fecha.')
    setSaving(true)
    try {
      await api.post('/clinic/appointments', {
        patient_id: patient.id,
        doctor_id: doctorId || null,
        starts_at: `${date}T${start}:00`,
        ends_at: `${date}T${endTime}:00`,
        treatments: treatments.map((t) => ({ treatment_id: t.treatment_id, tooth_number: t.tooth_number || null, price: t.price })),
      })
      toast.success('Cita creada.')
      onCreated(); onClose()
    } catch (err) { toast.error(apiError(err)) } finally { setSaving(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title="Nueva cita" footer={<>
      <Button variant="secondary" onClick={onClose}>Cancelar</Button>
      <Button onClick={submit} loading={saving}>Crear cita</Button>
    </>}>
      <div className="space-y-4">
        {/* Paciente */}
        {patient ? (
          <div className="flex items-center justify-between rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm dark:border-zinc-700">
            <span><span className="text-zinc-400">Paciente:</span> <b>{patient.name}</b></span>
            {!fixedPatient && <button onClick={() => setPatient(null)} className="text-xs text-accent">Cambiar</button>}
          </div>
        ) : (
          <div>
            <Input id="ps" label="Buscar paciente" placeholder="nombre, DUI o teléfono…" value={search} onChange={(e) => doSearch(e.target.value)} />
            {results.length > 0 && (
              <div className="mt-1.5 divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-700">
                {results.map((p) => (
                  <button key={p.id} onClick={() => { setPatient({ id: p.id, name: p.full_name }); setResults([]); setSearch('') }}
                    className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800">
                    <span>{p.full_name}</span>
                    <span className="text-xs text-zinc-400">{p.dui || `${p.age ?? '—'} años`}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <Select id="doc" label="Doctor" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
          <option value="">Doctor responsable del paciente</option>
          {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
        </Select>

        <div className="grid grid-cols-2 gap-3">
          <Input id="dt" type="date" label="Fecha" value={date} onChange={(e) => setDate(e.target.value)} />
          <Input id="st" type="time" label="Hora inicio" value={start} onChange={(e) => setStart(e.target.value)} />
        </div>

        {/* Tratamientos de la cita */}
        <div className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-700">
          <p className="field-label">Tratamientos a realizar (definen costo y duración)</p>
          {treatments.length === 0 && <p className="mb-2 text-xs text-zinc-400">Ninguno. La cita durará 30 min por defecto.</p>}
          <div className="space-y-1.5">
            {treatments.map((t) => (
              <div key={t.key} className="flex items-center gap-2 rounded-lg bg-zinc-50 px-2.5 py-1.5 text-sm dark:bg-zinc-800/60">
                <span className="min-w-0 flex-1 truncate">{t.name}</span>
                <input value={t.tooth_number} onChange={(e) => setToothTx(t.key, e.target.value)} placeholder="Diente"
                  className="w-16 rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-900" />
                <span className="tabular-nums text-zinc-500">{money(t.price)}</span>
                <span className="tabular-nums text-xs text-zinc-400">{t.duration}m</span>
                <button onClick={() => removeTx(t.key)} className="text-red-500">✕</button>
              </div>
            ))}
          </div>
          <div className="mt-2">
            <Select id="txp" value={txPick} onChange={(e) => e.target.value && addTx(e.target.value)}>
              <option value="">+ Agregar tratamiento…</option>
              {catalog.map((t) => <option key={t.id} value={t.id}>{t.name} ({money(t.default_price)} · {t.duration_minutes}m)</option>)}
            </Select>
          </div>
        </div>

        {/* Resumen */}
        <div className="flex items-center justify-between rounded-xl bg-accent-soft px-4 py-3 text-sm dark:bg-accent/15">
          <span className="text-zinc-600 dark:text-zinc-300">Fin estimado: <b>{endTime}</b> ({totalMin} min)</span>
          <span className="font-semibold">Costo: {money(totalCost)}</span>
        </div>
      </div>
    </Modal>
  )
}

function computeEnd(start: string, minutes: number): string {
  const [h, m] = start.split(':').map(Number)
  const total = h * 60 + m + minutes
  const hh = Math.floor(total / 60) % 24
  const mm = total % 60
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}
