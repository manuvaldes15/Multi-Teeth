import { useEffect, useState, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Card, PageLoader } from '../../components/ui/misc'
import { Button } from '../../components/ui/Button'
import { Select, Input } from '../../components/ui/Field'
import { api, apiError } from '../../lib/api'
import { toast } from '../../components/ui/toast'
import { useAuthStore } from '../../stores/authStore'
import { Odontogram, type ConditionCatalogItem } from '../../components/odontogram/Odontogram'
import { AppointmentFormModal } from '../../components/clinic/AppointmentFormModal'
import type { AppliedCondition } from '../../components/odontogram/Tooth'
import { toothName } from '../../lib/odontogram'
import { DENTITION_LABEL, money, type DentitionType, type Treatment, type PatientTreatment } from '../../lib/clinicalTypes'

interface Surface { id: string; code: string; name: string }
interface State { id: string; code: string; name: string; color: string | null }
interface Disease { id: string; name: string; description: string | null; is_system: boolean }
interface PatientDisease { id: string; disease: Disease; notes: string | null; diagnosed_at: string | null }

export function OdontogramPage() {
  const { id } = useParams<{ id: string }>()
  const { hasPermission } = useAuthStore()
  const canEdit = hasPermission('odontogram.edit')

  const [loading, setLoading] = useState(true)
  const [patient, setPatient] = useState<{ full_name: string; dentition_type: DentitionType; age: number | null } | null>(null)
  const [teeth, setTeeth] = useState<Record<number, AppliedCondition[]>>({})
  const [conditions, setConditions] = useState<ConditionCatalogItem[]>([])
  const [surfaces, setSurfaces] = useState<Surface[]>([])
  const [states, setStates] = useState<State[]>([])
  const [selected, setSelected] = useState<number | null>(null)

  // form del panel
  const [pick, setPick] = useState({ condition_id: '', surface_id: '', state_id: '', notes: '' })

  // cuadro médico
  const [patientDiseases, setPatientDiseases] = useState<PatientDisease[]>([])
  const [diseases, setDiseases] = useState<Disease[]>([])
  const [diseasePick, setDiseasePick] = useState('')

  // tratamientos
  const [catalogTreatments, setCatalogTreatments] = useState<Treatment[]>([])
  const [patientTreatments, setPatientTreatments] = useState<PatientTreatment[]>([])
  const [treatmentPick, setTreatmentPick] = useState('')

  // cita rápida
  const [apptOpen, setApptOpen] = useState(false)

  const loadTreatments = useCallback(async () => {
    const { data } = await api.get(`/clinic/patients/${id}/treatments`)
    setPatientTreatments(data.data)
  }, [id])

  const loadOdontogram = useCallback(async () => {
    const { data } = await api.get(`/clinic/patients/${id}/odontogram`)
    setPatient(data.data.patient)
    const map: Record<number, AppliedCondition[]> = {}
    Object.entries(data.data.teeth).forEach(([k, v]) => { map[Number(k)] = v as AppliedCondition[] })
    setTeeth(map)
  }, [id])

  const loadDiseases = useCallback(async () => {
    const [pd, cat] = await Promise.all([
      api.get(`/clinic/patients/${id}/diseases`),
      api.get('/clinic/diseases'),
    ])
    setPatientDiseases(pd.data.data)
    setDiseases(cat.data.data)
  }, [id])

  useEffect(() => {
    (async () => {
      try {
        const cat = await api.get('/clinic/odontogram/catalogs')
        setConditions(cat.data.data.conditions)
        setSurfaces(cat.data.data.surfaces)
        setStates(cat.data.data.states)
        await loadOdontogram()
        await loadDiseases()
        await loadTreatments()
        const tc = await api.get('/clinic/treatments?active_only=1')
        setCatalogTreatments(tc.data.data)
      } catch (err) {
        toast.error(apiError(err))
      } finally {
        setLoading(false)
      }
    })()
  }, [loadOdontogram, loadDiseases, loadTreatments])

  const assignTreatment = async () => {
    if (!selected || !treatmentPick) return
    try {
      await api.post(`/clinic/patients/${id}/treatments`, { treatment_id: treatmentPick, tooth_number: selected })
      toast.success(`Tratamiento asignado al diente ${selected}.`)
      setTreatmentPick('')
      await loadTreatments()
    } catch (err) { toast.error(apiError(err)) }
  }

  const selectedCondition = conditions.find((c) => c.id === pick.condition_id)

  const applyCondition = async () => {
    if (!selected || !pick.condition_id) return toast.error('Selecciona diente y condición.')
    try {
      const payload: Record<string, unknown> = { tooth_number: selected, condition_id: pick.condition_id }
      if (pick.surface_id) payload.surface_id = pick.surface_id
      if (pick.state_id) payload.state_id = pick.state_id
      if (pick.notes) payload.notes = pick.notes
      await api.post(`/clinic/patients/${id}/tooth-conditions`, payload)
      toast.success(`Condición aplicada al diente ${selected}.`)
      setPick({ condition_id: '', surface_id: '', state_id: '', notes: '' })
      await loadOdontogram()
    } catch (err) { toast.error(apiError(err)) }
  }

  const removeCondition = async (tcId: string) => {
    try {
      await api.delete(`/clinic/patients/${id}/tooth-conditions/${tcId}`)
      await loadOdontogram()
    } catch (err) { toast.error(apiError(err)) }
  }

  const changeDentition = async (value: string) => {
    try {
      await api.patch(`/clinic/patients/${id}`, { dentition_type: value })
      toast.success('Dentición actualizada.')
      await loadOdontogram()
      setSelected(null)
    } catch (err) { toast.error(apiError(err)) }
  }

  const attachDisease = async () => {
    if (!diseasePick) return
    try {
      await api.post(`/clinic/patients/${id}/diseases`, { disease_id: diseasePick })
      setDiseasePick('')
      await loadDiseases()
    } catch (err) { toast.error(apiError(err)) }
  }
  const detachDisease = async (pdId: string) => {
    try { await api.delete(`/clinic/patients/${id}/diseases/${pdId}`); await loadDiseases() } catch (err) { toast.error(apiError(err)) }
  }

  if (loading || !patient) return <PageLoader />

  const selectedConditions = selected ? teeth[selected] ?? [] : []
  const toothTreatments = selected ? patientTreatments.filter((t) => t.tooth_number === selected) : []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to={`/app/patients/${id}`} className="text-sm text-zinc-500 hover:text-accent dark:text-zinc-400">← {patient.full_name}</Link>
          <h1 className="text-2xl font-semibold tracking-tight">Odontograma</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {hasPermission('appointments.create') && (
            <Button size="sm" onClick={() => setApptOpen(true)}>📅 Nueva cita</Button>
          )}
          <span className="text-sm text-zinc-500 dark:text-zinc-400">Dentición:</span>
          <Select id="dent" value={patient.dentition_type} onChange={(e) => changeDentition(e.target.value)} className="!w-auto" disabled={!hasPermission('patients.edit')}>
            <option value="permanent">{DENTITION_LABEL.permanent}</option>
            <option value="deciduous">{DENTITION_LABEL.deciduous}</option>
            <option value="mixed">{DENTITION_LABEL.mixed}</option>
          </Select>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Odontogram dentition={patient.dentition_type} teeth={teeth} selected={selected} onSelect={setSelected} legend={conditions} />

        {/* Panel del diente */}
        <div className="space-y-4">
          <Card className="p-5">
            {!selected ? (
              <p className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">Selecciona un diente para ver su información.</p>
            ) : (
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-sm font-bold text-accent dark:bg-accent/20 dark:text-indigo-300">{selected}</span>
                    <div>
                      <p className="text-sm font-semibold leading-tight">{toothName(selected)}</p>
                      <p className="text-xs text-zinc-400">FDI {selected}</p>
                    </div>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">Condiciones / estados</p>
                  {selectedConditions.length === 0 ? (
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">Diente sano (sin condiciones).</p>
                  ) : (
                    <div className="space-y-2">
                      {selectedConditions.map((c) => (
                        <div key={c.id} className="flex items-start gap-2 rounded-lg border border-zinc-100 p-2.5 dark:border-zinc-800">
                          <span className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded" style={{ backgroundColor: c.condition.color }} />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium">{c.condition.name}</p>
                            <p className="text-xs text-zinc-400">
                              {[c.surface?.name, c.state?.name].filter(Boolean).join(' · ') || 'Diente completo'}
                            </p>
                            {c.notes && <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{c.notes}</p>}
                          </div>
                          {canEdit && <button onClick={() => removeCondition(c.id)} className="text-xs text-red-500 hover:underline">Quitar</button>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {canEdit && (
                  <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">Agregar condición</p>
                    <div className="space-y-2.5">
                      <Select id="cond" value={pick.condition_id} onChange={(e) => setPick((p) => ({ ...p, condition_id: e.target.value, surface_id: '', state_id: '' }))}>
                        <option value="">Selecciona condición…</option>
                        {conditions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </Select>
                      {selectedCondition && selectedCondition.applies_to !== 'tooth' && (
                        <Select id="surf" value={pick.surface_id} onChange={(e) => setPick((p) => ({ ...p, surface_id: e.target.value }))}>
                          <option value="">Superficie / área…</option>
                          {surfaces.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </Select>
                      )}
                      {selectedCondition?.has_state && (
                        <Select id="state" value={pick.state_id} onChange={(e) => setPick((p) => ({ ...p, state_id: e.target.value }))}>
                          <option value="">Estado…</option>
                          {states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </Select>
                      )}
                      <Input id="notes" placeholder="Notas (opcional)" value={pick.notes} onChange={(e) => setPick((p) => ({ ...p, notes: e.target.value }))} />
                      <Button onClick={applyCondition} className="w-full" size="sm">Aplicar al diente {selected}</Button>
                    </div>
                  </div>
                )}

                {/* Tratamientos del diente */}
                <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">Tratamientos del diente</p>
                  {toothTreatments.length === 0 ? (
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">Ninguno asignado.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {toothTreatments.map((t) => (
                        <div key={t.id} className="flex items-center justify-between rounded-lg border border-zinc-100 px-2.5 py-1.5 text-sm dark:border-zinc-800">
                          <span>{t.name}</span>
                          <span className="tabular-nums text-zinc-500">{money(t.price)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {canEdit && (
                    <div className="mt-2 flex gap-2">
                      <Select id="trt" value={treatmentPick} onChange={(e) => setTreatmentPick(e.target.value)}>
                        <option value="">Asignar tratamiento…</option>
                        {catalogTreatments.map((t) => <option key={t.id} value={t.id}>{t.name} ({money(t.default_price)})</option>)}
                      </Select>
                      <Button size="sm" onClick={assignTreatment}>Asignar</Button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Cuadro médico (enfermedades) */}
      <Card className="p-6">
        <h2 className="mb-4 text-sm font-semibold text-zinc-500 dark:text-zinc-400">Cuadro médico (enfermedades)</h2>
        <div className="mb-4 flex flex-wrap gap-2">
          {patientDiseases.length === 0 && <p className="text-sm text-zinc-500 dark:text-zinc-400">Sin enfermedades registradas.</p>}
          {patientDiseases.map((pd) => (
            <span key={pd.id} className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
              {pd.disease.name}
              {hasPermission('patients.edit') && <button onClick={() => detachDisease(pd.id)} className="text-red-400 hover:text-red-600">✕</button>}
            </span>
          ))}
        </div>
        {hasPermission('patients.edit') && (
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[220px] flex-1">
              <Select id="dis" label="Agregar enfermedad" value={diseasePick} onChange={(e) => setDiseasePick(e.target.value)}>
                <option value="">Selecciona del catálogo…</option>
                {diseases.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </div>
            <Button onClick={attachDisease} size="sm">Agregar</Button>
          </div>
        )}
      </Card>

      <AppointmentFormModal
        open={apptOpen}
        onClose={() => setApptOpen(false)}
        onCreated={() => { void loadTreatments() }}
        fixedPatient={{ id: id!, name: patient.full_name }}
      />
    </div>
  )
}
