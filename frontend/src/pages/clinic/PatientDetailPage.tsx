import { useEffect, useRef, useState, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { Card, Badge, PageLoader } from '../../components/ui/misc'
import { Button } from '../../components/ui/Button'
import { Input, Select } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { api, apiError } from '../../lib/api'
import { toast } from '../../components/ui/toast'
import { useAuthStore } from '../../stores/authStore'
import { Avatar } from './PatientsPage'
import { PatientTreatmentsTab } from './PatientTreatmentsTab'
import { PatientBudgetsTab } from './PatientBudgetsTab'
import { PatientFamilyTab } from './PatientFamilyTab'
import type { Patient, DirectoryUser } from '../../lib/clinicalTypes'
import { DENTITION_LABEL } from '../../lib/clinicalTypes'

type Tab = 'datos' | 'contactos' | 'responsables' | 'anexos' | 'tratamientos' | 'presupuestos'

export function PatientDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { hasPermission } = useAuthStore()
  const [patient, setPatient] = useState<Patient | null>(null)
  const [doctors, setDoctors] = useState<DirectoryUser[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>('datos')

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/clinic/patients/${id}`)
      setPatient(data.data)
    } catch (err) {
      toast.error(apiError(err))
      navigate('/app/patients')
    } finally {
      setLoading(false)
    }
  }, [id, navigate])

  useEffect(() => { void load() }, [load])
  useEffect(() => { api.get('/clinic/doctors').then(({ data }) => setDoctors(data.data)).catch(() => {}) }, [])

  if (loading || !patient) return <PageLoader />

  const canEdit = hasPermission('patients.edit')
  const tabs: { key: Tab; label: string }[] = [
    { key: 'datos', label: 'Datos' },
    { key: 'tratamientos', label: 'Tratamientos' },
    { key: 'presupuestos', label: 'Presupuestos' },
    { key: 'contactos', label: `Contactos (${patient.contacts?.length ?? 0})` },
    { key: 'responsables', label: 'Familia y acceso' },
    { key: 'anexos', label: `Anexos (${patient.attachments?.length ?? 0})` },
  ]

  return (
    <div className="space-y-6">
      <Link to="/app/patients" className="inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-accent dark:text-zinc-400">
        ← Volver a pacientes
      </Link>

      {/* Cabecera */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center gap-5">
          <PhotoBlock patient={patient} canEdit={canEdit} onDone={load} />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold tracking-tight">{patient.full_name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
              <span>{patient.age != null ? `${patient.age} años` : 'Edad N/D'}</span>
              <span>·</span>
              <span>{DENTITION_LABEL[patient.dentition_type]}</span>
              <Badge tone={patient.status === 'active' ? 'green' : 'zinc'}>{patient.status}</Badge>
            </div>
          </div>
          <div className="flex gap-2">
            <Link to={`/app/patients/${patient.id}/odontograma`}>
              <Button variant="secondary">🦷 Odontograma</Button>
            </Link>
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-zinc-200 dark:border-zinc-800">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === t.key
                ? 'border-accent text-accent'
                : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'datos' && <DatosTab patient={patient} doctors={doctors} canEdit={canEdit} onSaved={load} />}
      {tab === 'tratamientos' && <PatientTreatmentsTab patientId={patient.id} canManage={hasPermission('treatments.manage')} />}
      {tab === 'presupuestos' && <PatientBudgetsTab patientId={patient.id} canManage={hasPermission('budgets.manage')} />}
      {tab === 'contactos' && <ContactosTab patient={patient} canEdit={canEdit} onChanged={load} />}
      {tab === 'responsables' && <PatientFamilyTab patient={patient} canManage={hasPermission('patients.access')} onChanged={load} />}
      {tab === 'anexos' && <AnexosTab patient={patient} canEdit={canEdit} onChanged={load} />}
    </div>
  )
}

// ---------- Foto ----------
function PhotoBlock({ patient, canEdit, onDone }: { patient: Patient; canEdit: boolean; onDone: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)

  const upload = async (file: File) => {
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('photo', file)
      await api.post(`/clinic/patients/${patient.id}/photo`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      toast.success('Foto actualizada.')
      onDone()
    } catch (err) {
      toast.error(apiError(err))
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="relative">
      <Avatar url={patient.photo_url} name={patient.full_name} size={72} />
      {canEdit && (
        <>
          <button
            onClick={() => fileRef.current?.click()}
            className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-accent text-white shadow-sm hover:bg-accent-hover"
            title="Cambiar foto"
          >
            {uploading ? '…' : '📷'}
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </>
      )}
    </div>
  )
}

// ---------- Datos ----------
function DatosTab({ patient, doctors, canEdit, onSaved }: { patient: Patient; doctors: DirectoryUser[]; canEdit: boolean; onSaved: () => void }) {
  const [form, setForm] = useState({
    first_name: patient.first_name, last_name: patient.last_name, dui: patient.dui ?? '',
    birthdate: patient.birthdate ?? '', sex: patient.sex ?? '', phone: patient.phone ?? '',
    email: patient.email ?? '', address: patient.address ?? '', dentition_type: patient.dentition_type,
    primary_doctor_id: patient.primary_doctor_id ?? '', medical_notes: patient.medical_notes ?? '', status: patient.status,
  })
  const [saving, setSaving] = useState(false)
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const save = async () => {
    setSaving(true)
    try {
      await api.patch(`/clinic/patients/${patient.id}`, form)
      toast.success('Datos guardados.')
      onSaved()
    } catch (err) {
      toast.error(apiError(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input id="fn" label="Nombre" value={form.first_name} onChange={(e) => set('first_name', e.target.value)} disabled={!canEdit} />
        <Input id="ln" label="Apellido" value={form.last_name} onChange={(e) => set('last_name', e.target.value)} disabled={!canEdit} />
        <Input id="dui" label="DUI" value={form.dui} onChange={(e) => set('dui', e.target.value)} disabled={!canEdit} />
        <Input id="bd" type="date" label="Fecha de nacimiento" value={form.birthdate} onChange={(e) => set('birthdate', e.target.value)} disabled={!canEdit} />
        <Select id="sex" label="Sexo" value={form.sex} onChange={(e) => set('sex', e.target.value)} disabled={!canEdit}>
          <option value="">—</option><option value="M">Masculino</option><option value="F">Femenino</option><option value="O">Otro</option>
        </Select>
        <Select id="dent" label={`Dentición (sugerida: ${DENTITION_LABEL[patient.suggested_dentition]})`} value={form.dentition_type} onChange={(e) => set('dentition_type', e.target.value)} disabled={!canEdit}>
          <option value="permanent">Permanente (adulto)</option>
          <option value="deciduous">Temporal (niño)</option>
          <option value="mixed">Mixta</option>
        </Select>
        <Input id="ph" label="Teléfono" value={form.phone} onChange={(e) => set('phone', e.target.value)} disabled={!canEdit} />
        <Input id="em" type="email" label="Correo" value={form.email} onChange={(e) => set('email', e.target.value)} disabled={!canEdit} />
        <Input id="addr" label="Dirección" value={form.address} onChange={(e) => set('address', e.target.value)} disabled={!canEdit} />
        <Select id="doc" label="Doctor responsable" value={form.primary_doctor_id} onChange={(e) => set('primary_doctor_id', e.target.value)} disabled={!canEdit}>
          <option value="">Sin asignar</option>
          {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
        </Select>
        <Select id="st" label="Estado" value={form.status} onChange={(e) => set('status', e.target.value)} disabled={!canEdit}>
          <option value="active">Activo</option><option value="inactive">Inactivo</option>
        </Select>
        <div className="sm:col-span-2">
          <label className="field-label">Notas médicas / alergias</label>
          <textarea
            className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            rows={3} value={form.medical_notes} onChange={(e) => set('medical_notes', e.target.value)} disabled={!canEdit}
          />
        </div>
      </div>
      {canEdit && <div className="mt-5 flex justify-end"><Button onClick={save} loading={saving}>Guardar cambios</Button></div>}
    </Card>
  )
}

// ---------- Contactos ----------
function ContactosTab({ patient, canEdit, onChanged }: { patient: Patient; canEdit: boolean; onChanged: () => void }) {
  const [form, setForm] = useState({ name: '', relationship: '', phone: '', email: '' })
  const [saving, setSaving] = useState(false)
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const add = async () => {
    if (!form.name) return toast.error('El nombre es requerido.')
    setSaving(true)
    try {
      await api.post(`/clinic/patients/${patient.id}/contacts`, form)
      toast.success('Contacto agregado.')
      setForm({ name: '', relationship: '', phone: '', email: '' })
      onChanged()
    } catch (err) { toast.error(apiError(err)) } finally { setSaving(false) }
  }
  const remove = async (cid: string) => {
    try { await api.delete(`/clinic/patients/${patient.id}/contacts/${cid}`); onChanged() } catch (err) { toast.error(apiError(err)) }
  }

  return (
    <div className="space-y-4">
      {(patient.contacts ?? []).length === 0 && <Card className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">Sin contactos responsables.</Card>}
      {(patient.contacts ?? []).map((c) => (
        <Card key={c.id} className="flex items-center justify-between p-4">
          <div>
            <p className="font-medium">{c.name} {c.relationship && <span className="text-xs text-zinc-400">· {c.relationship}</span>}</p>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">{[c.phone, c.email].filter(Boolean).join(' · ') || 'Sin contacto'}</p>
          </div>
          {canEdit && <Button size="sm" variant="ghost" className="text-red-600" onClick={() => remove(c.id)}>Eliminar</Button>}
        </Card>
      ))}
      {canEdit && (
        <Card className="p-4">
          <p className="mb-3 text-sm font-semibold text-zinc-500 dark:text-zinc-400">Agregar contacto responsable</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input id="cn" label="Nombre" value={form.name} onChange={(e) => set('name', e.target.value)} />
            <Input id="cr" label="Parentesco" placeholder="madre, padre, tutor…" value={form.relationship} onChange={(e) => set('relationship', e.target.value)} />
            <Input id="cp" label="Teléfono" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
            <Input id="ce" label="Correo" value={form.email} onChange={(e) => set('email', e.target.value)} />
          </div>
          <div className="mt-4 flex justify-end"><Button onClick={add} loading={saving} size="sm">Agregar</Button></div>
        </Card>
      )}
    </div>
  )
}

// ---------- Anexos ----------
function AnexosTab({ patient, canEdit, onChanged }: { patient: Patient; canEdit: boolean; onChanged: () => void }) {
  const [open, setOpen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const [meta, setMeta] = useState({ type: 'radiografia', title: '', tooth_number: '', notes: '' })
  const [uploading, setUploading] = useState(false)

  const upload = async () => {
    const file = fileRef.current?.files?.[0]
    if (!file) return toast.error('Selecciona un archivo.')
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('type', meta.type)
      if (meta.title) fd.append('title', meta.title)
      if (meta.tooth_number) fd.append('tooth_number', meta.tooth_number)
      if (meta.notes) fd.append('notes', meta.notes)
      await api.post(`/clinic/patients/${patient.id}/attachments`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      toast.success('Anexo subido.')
      setOpen(false); setMeta({ type: 'radiografia', title: '', tooth_number: '', notes: '' })
      onChanged()
    } catch (err) { toast.error(apiError(err)) } finally { setUploading(false) }
  }
  const remove = async (aid: string) => {
    try { await api.delete(`/clinic/patients/${patient.id}/attachments/${aid}`); onChanged() } catch (err) { toast.error(apiError(err)) }
  }

  const isImage = (m: string | null) => m?.startsWith('image/')

  return (
    <div className="space-y-4">
      {canEdit && <div className="flex justify-end"><Button size="sm" onClick={() => setOpen(true)}>+ Subir anexo</Button></div>}
      {(patient.attachments ?? []).length === 0 ? (
        <Card className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">Sin anexos (radiografías, fotos de progreso).</Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(patient.attachments ?? []).map((a) => (
            <Card key={a.id} className="overflow-hidden">
              {isImage(a.mime) ? (
                <a href={a.url ?? '#'} target="_blank" rel="noreferrer">
                  <img src={a.url ?? ''} alt={a.title ?? ''} className="h-40 w-full object-cover" />
                </a>
              ) : (
                <a href={a.url ?? '#'} target="_blank" rel="noreferrer" className="flex h-40 items-center justify-center bg-zinc-100 text-4xl dark:bg-zinc-800">📄</a>
              )}
              <div className="p-3">
                <div className="flex items-center justify-between">
                  <Badge tone="indigo">{a.type}</Badge>
                  {a.tooth_number && <span className="text-xs text-zinc-400">Diente {a.tooth_number}</span>}
                </div>
                <p className="mt-1 truncate text-sm font-medium">{a.title}</p>
                {a.notes && <p className="truncate text-xs text-zinc-400">{a.notes}</p>}
                {canEdit && <button onClick={() => remove(a.id)} className="mt-2 text-xs text-red-500 hover:underline">Eliminar</button>}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Subir anexo" footer={<>
        <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
        <Button onClick={upload} loading={uploading}>Subir</Button>
      </>}>
        <div className="space-y-4">
          <input ref={fileRef} type="file" accept="image/*,application/pdf" className="block w-full text-sm text-zinc-500 file:mr-3 file:rounded-lg file:border-0 file:bg-accent-soft file:px-3 file:py-2 file:text-accent dark:file:bg-accent/20" />
          <Select id="at" label="Tipo" value={meta.type} onChange={(e) => setMeta((m) => ({ ...m, type: e.target.value }))}>
            <option value="radiografia">Radiografía</option>
            <option value="foto_progreso">Foto de progreso</option>
            <option value="documento">Documento</option>
            <option value="otro">Otro</option>
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input id="ati" label="Título" value={meta.title} onChange={(e) => setMeta((m) => ({ ...m, title: e.target.value }))} />
            <Input id="ato" label="Diente (FDI, opcional)" value={meta.tooth_number} onChange={(e) => setMeta((m) => ({ ...m, tooth_number: e.target.value }))} />
          </div>
          <Input id="an" label="Notas" value={meta.notes} onChange={(e) => setMeta((m) => ({ ...m, notes: e.target.value }))} />
        </div>
      </Modal>
    </div>
  )
}
