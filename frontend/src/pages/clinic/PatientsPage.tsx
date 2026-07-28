import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, Badge, PageLoader } from '../../components/ui/misc'
import { Button } from '../../components/ui/Button'
import { Input, Select } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { api, apiError } from '../../lib/api'
import { toast } from '../../components/ui/toast'
import { useAuthStore } from '../../stores/authStore'
import type { Patient, DirectoryUser } from '../../lib/clinicalTypes'
import { DENTITION_LABEL } from '../../lib/clinicalTypes'

const emptyForm = {
  first_name: '', last_name: '', dui: '', birthdate: '', sex: '',
  phone: '', email: '', address: '', dentition_type: '', primary_doctor_id: '', medical_notes: '',
}

export function PatientsPage() {
  const { hasPermission } = useAuthStore()
  const navigate = useNavigate()
  const [patients, setPatients] = useState<Patient[]>([])
  const [doctors, setDoctors] = useState<DirectoryUser[]>([])
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState({ search: '', status: '', doctor_id: '' })

  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ ...emptyForm })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (filters.search) params.set('search', filters.search)
      if (filters.status) params.set('status', filters.status)
      if (filters.doctor_id) params.set('doctor_id', filters.doctor_id)
      params.set('per_page', '50')
      const { data } = await api.get(`/clinic/patients?${params}`)
      setPatients(data.data.data)
    } catch (err) {
      toast.error(apiError(err))
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => { void load() }, [load])
  useEffect(() => {
    api.get('/clinic/doctors').then(({ data }) => setDoctors(data.data)).catch(() => {})
  }, [])

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const create = async () => {
    setSaving(true)
    setError('')
    try {
      const { data } = await api.post('/clinic/patients', form)
      toast.success('Paciente creado.')
      setOpen(false)
      setForm({ ...emptyForm })
      navigate(`/app/patients/${data.data.id}`)
    } catch (err) {
      setError(apiError(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Pacientes</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Fichas clínicas de tu clínica.</p>
        </div>
        {hasPermission('patients.create') && <Button onClick={() => { setForm({ ...emptyForm }); setError(''); setOpen(true) }}>+ Nuevo paciente</Button>}
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Input id="s" placeholder="Buscar nombre, DUI o teléfono…" value={filters.search} onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))} />
          <Select id="st" value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
            <option value="">Todos los estados</option>
            <option value="active">Activo</option>
            <option value="inactive">Inactivo</option>
          </Select>
          <Select id="dr" value={filters.doctor_id} onChange={(e) => setFilters((f) => ({ ...f, doctor_id: e.target.value }))}>
            <option value="">Todos los doctores</option>
            {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
          </Select>
        </div>
      </Card>

      {loading ? (
        <PageLoader />
      ) : patients.length === 0 ? (
        <Card className="py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">No hay pacientes todavía.</Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {patients.map((p) => (
            <Card key={p.id} className="cursor-pointer p-5 transition-transform hover:-translate-y-0.5" >
              <button onClick={() => navigate(`/app/patients/${p.id}`)} className="w-full text-left">
                <div className="flex items-center gap-3">
                  <Avatar url={p.photo_url} name={p.full_name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{p.full_name}</p>
                    <p className="truncate text-xs text-zinc-400">{p.age != null ? `${p.age} años` : 'Edad N/D'} · {DENTITION_LABEL[p.dentition_type]}</p>
                  </div>
                  <Badge tone={p.status === 'active' ? 'green' : 'zinc'}>{p.status}</Badge>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                  <span>{p.dui || 'Sin DUI'}</span>
                  <span>{p.primary_doctor?.full_name ?? 'Sin doctor'}</span>
                </div>
              </button>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Nuevo paciente"
        footer={<>
          <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button onClick={create} loading={saving}>Crear</Button>
        </>}
      >
        <div className="space-y-4">
          {error && <div className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <Input id="fn" label="Nombre" value={form.first_name} onChange={(e) => set('first_name', e.target.value)} />
            <Input id="ln" label="Apellido" value={form.last_name} onChange={(e) => set('last_name', e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input id="dui" label="DUI" value={form.dui} onChange={(e) => set('dui', e.target.value)} />
            <Input id="bd" type="date" label="Fecha de nacimiento" value={form.birthdate} onChange={(e) => set('birthdate', e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select id="sex" label="Sexo" value={form.sex} onChange={(e) => set('sex', e.target.value)}>
              <option value="">—</option>
              <option value="M">Masculino</option>
              <option value="F">Femenino</option>
              <option value="O">Otro</option>
            </Select>
            <Select id="dent" label="Dentición (auto por edad)" value={form.dentition_type} onChange={(e) => set('dentition_type', e.target.value)}>
              <option value="">Automática</option>
              <option value="permanent">Permanente (adulto)</option>
              <option value="deciduous">Temporal (niño)</option>
              <option value="mixed">Mixta</option>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input id="ph" label="Teléfono" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
            <Input id="em" type="email" label="Correo" value={form.email} onChange={(e) => set('email', e.target.value)} />
          </div>
          <Select id="doc" label="Doctor responsable" value={form.primary_doctor_id} onChange={(e) => set('primary_doctor_id', e.target.value)}>
            <option value="">Sin asignar</option>
            {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
          </Select>
        </div>
      </Modal>
    </div>
  )
}

export function Avatar({ url, name, size = 44 }: { url: string | null; name: string; size?: number }) {
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
  if (url) {
    return <img src={url} alt={name} width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  }
  return (
    <div className="flex shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent dark:bg-accent/20 dark:text-indigo-300" style={{ width: size, height: size }}>
      {initials || '?'}
    </div>
  )
}
