import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Card, Badge } from '../../components/ui/misc'
import { Button } from '../../components/ui/Button'
import { Input, Select } from '../../components/ui/Field'
import { api, apiError } from '../../lib/api'
import { toast } from '../../components/ui/toast'
import type { Patient, DirectoryUser } from '../../lib/clinicalTypes'

interface Dependent { id: string; full_name: string; age: number | null; has_account: boolean }

export function PatientFamilyTab({ patient, canManage, onChanged }: { patient: Patient; canManage: boolean; onChanged: () => void }) {
  const [dependents, setDependents] = useState<Dependent[]>([])

  const loadDeps = useCallback(async () => {
    try { const { data } = await api.get(`/clinic/patients/${patient.id}/dependents`); setDependents(data.data) }
    catch { /* ignore */ }
  }, [patient.id])
  useEffect(() => { void loadDeps() }, [loadDeps])

  return (
    <div className="space-y-4">
      <AccountCard patient={patient} canManage={canManage} onChanged={onChanged} />
      {patient.has_account && (
        <DependentsCard patientId={patient.id} dependents={dependents} canManage={canManage} onChanged={loadDeps} />
      )}
      <GuardiansCard patient={patient} canManage={canManage} onChanged={onChanged} />
    </div>
  )
}

// ---------- Cuenta de acceso propia ----------
function AccountCard({ patient, canManage, onChanged }: { patient: Patient; canManage: boolean; onChanged: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [tempPass, setTempPass] = useState<string | null>(null)

  const create = async () => {
    if (!email) return toast.error('Escribe un correo.')
    setSaving(true)
    try {
      const { data } = await api.post(`/clinic/patients/${patient.id}/account`, { email, password: password || null })
      setTempPass(data.data.temporary_password ?? null)
      toast.success('Cuenta creada.')
      onChanged()
    } catch (err) { toast.error(apiError(err)) } finally { setSaving(false) }
  }

  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-lg dark:bg-accent/20">🔑</div>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">Cuenta de acceso del paciente</h3>
          {patient.has_account ? (
            <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
              Este paciente puede iniciar sesión en el portal.
              <Badge tone="green">{patient.account_email}</Badge>
            </p>
          ) : (
            <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
              Aún no tiene acceso. Créale una cuenta para que gestione sus citas (ideal para el <b>padre/responsable</b>,
              o para un hijo que ya es independiente).
            </p>
          )}
        </div>
      </div>

      {!patient.has_account && canManage && (
        <div className="mt-4 space-y-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input id="ae" type="email" label="Correo" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Input id="ap" type="password" label="Contraseña (opcional)" placeholder="Se genera una si la dejas vacía" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="flex justify-end"><Button size="sm" onClick={create} loading={saving}>Crear cuenta</Button></div>
          {tempPass && (
            <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
              Contraseña temporal generada: <b className="font-mono">{tempPass}</b> — compártela con el paciente (pídele cambiarla).
            </div>
          )}
        </div>
      )}
    </Card>
  )
}

// ---------- Hijos / dependientes ----------
function DependentsCard({ patientId, dependents, canManage, onChanged }: { patientId: string; dependents: Dependent[]; canManage: boolean; onChanged: () => void }) {
  const [form, setForm] = useState({ first_name: '', last_name: '', birthdate: '', sex: '', relationship: 'hijo/a' })
  const [saving, setSaving] = useState(false)
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const add = async () => {
    if (!form.first_name || !form.last_name) return toast.error('Nombre y apellido del hijo son requeridos.')
    setSaving(true)
    try {
      await api.post(`/clinic/patients/${patientId}/dependents`, form)
      toast.success('Dependiente agregado.')
      setForm({ first_name: '', last_name: '', birthdate: '', sex: '', relationship: 'hijo/a' })
      onChanged()
    } catch (err) { toast.error(apiError(err)) } finally { setSaving(false) }
  }
  const unlink = async (childId: string) => {
    try { await api.delete(`/clinic/patients/${patientId}/dependents/${childId}`); onChanged() } catch (err) { toast.error(apiError(err)) }
  }

  return (
    <Card className="p-5">
      <h3 className="mb-1 font-semibold">Hijos / dependientes</h3>
      <p className="mb-4 text-sm text-zinc-500 dark:text-zinc-400">Pacientes que este responsable gestiona desde su portal.</p>

      {dependents.length === 0 ? (
        <p className="text-sm text-zinc-400">Sin dependientes.</p>
      ) : (
        <div className="space-y-2">
          {dependents.map((d) => (
            <div key={d.id} className="flex items-center justify-between rounded-xl border border-zinc-100 px-3.5 py-2.5 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Link to={`/app/patients/${d.id}`} className="font-medium text-accent hover:underline">{d.full_name}</Link>
                <span className="text-xs text-zinc-400">{d.age != null ? `${d.age} años` : ''}</span>
                {d.has_account ? <Badge tone="green">con cuenta</Badge> : <Badge tone="zinc">sin cuenta</Badge>}
              </div>
              {canManage && <button onClick={() => unlink(d.id)} className="text-xs text-red-500 hover:underline">Desvincular</button>}
            </div>
          ))}
        </div>
      )}

      {canManage && (
        <div className="mt-4 space-y-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Agregar hijo (nuevo paciente)</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input id="cf" label="Nombre" value={form.first_name} onChange={(e) => set('first_name', e.target.value)} />
            <Input id="cl" label="Apellido" value={form.last_name} onChange={(e) => set('last_name', e.target.value)} />
            <Input id="cb" type="date" label="Fecha de nacimiento" value={form.birthdate} onChange={(e) => set('birthdate', e.target.value)} />
            <Select id="cs" label="Sexo" value={form.sex} onChange={(e) => set('sex', e.target.value)}>
              <option value="">—</option><option value="M">Masculino</option><option value="F">Femenino</option><option value="O">Otro</option>
            </Select>
          </div>
          <div className="flex items-end justify-between gap-3">
            <div className="w-40">
              <Input id="cr" label="Parentesco" value={form.relationship} onChange={(e) => set('relationship', e.target.value)} />
            </div>
            <Button size="sm" onClick={add} loading={saving}>Agregar hijo</Button>
          </div>
        </div>
      )}
    </Card>
  )
}

// ---------- Otros responsables con acceso (usuarios existentes) ----------
function GuardiansCard({ patient, canManage, onChanged }: { patient: Patient; canManage: boolean; onChanged: () => void }) {
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<DirectoryUser[]>([])
  const [rel, setRel] = useState('')

  const doSearch = async (q: string) => {
    setSearch(q)
    if (q.length < 2) return setResults([])
    try { const { data } = await api.get(`/clinic/portal-users?search=${encodeURIComponent(q)}`); setResults(data.data) } catch { /* ignore */ }
  }
  const link = async (userId: string) => {
    try {
      await api.post(`/clinic/patients/${patient.id}/guardians`, { user_id: userId, relationship: rel })
      toast.success('Responsable vinculado.'); setSearch(''); setResults([]); setRel(''); onChanged()
    } catch (err) { toast.error(apiError(err)) }
  }
  const unlink = async (gid: string) => {
    try { await api.delete(`/clinic/patients/${patient.id}/guardians/${gid}`); onChanged() } catch (err) { toast.error(apiError(err)) }
  }

  return (
    <Card className="p-5">
      <h3 className="mb-1 font-semibold">Otros responsables con acceso</h3>
      <p className="mb-4 text-sm text-zinc-500 dark:text-zinc-400">Vincula una cuenta ya existente (ej. otro tutor) para que también gestione a este paciente.</p>

      {(patient.guardians ?? []).length === 0 ? (
        <p className="text-sm text-zinc-400">Nadie más tiene acceso.</p>
      ) : (patient.guardians ?? []).map((g) => (
        <div key={g.id} className="mb-2 flex items-center justify-between rounded-xl border border-zinc-100 px-3.5 py-2.5 dark:border-zinc-800">
          <div>
            <p className="font-medium">{g.user?.full_name} {g.relationship && <span className="text-xs text-zinc-400">· {g.relationship}</span>}</p>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">{g.user?.email}</p>
          </div>
          {canManage && <button onClick={() => unlink(g.id)} className="text-xs text-red-500 hover:underline">Revocar</button>}
        </div>
      ))}

      {canManage && (
        <div className="mt-4 grid gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800 sm:grid-cols-2">
          <Input id="gs" label="Buscar usuario" placeholder="nombre o correo…" value={search} onChange={(e) => doSearch(e.target.value)} />
          <Input id="gr" label="Parentesco" value={rel} onChange={(e) => setRel(e.target.value)} />
          {results.length > 0 && (
            <div className="sm:col-span-2 divide-y divide-zinc-100 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-700">
              {results.map((u) => (
                <button key={u.id} onClick={() => link(u.id)} className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800">
                  <span>{u.full_name} <span className="text-xs text-zinc-400">{u.email}</span></span>
                  <span className="text-accent">Vincular</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </Card>
  )
}
