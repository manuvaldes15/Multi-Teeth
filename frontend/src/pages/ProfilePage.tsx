import { useState, type FormEvent } from 'react'
import { Card } from '../components/ui/misc'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Field'
import { useAuthStore } from '../stores/authStore'
import { api, apiError } from '../lib/api'
import { toast } from '../components/ui/toast'

export function ProfilePage() {
  const { user } = useAuthStore()
  const [form, setForm] = useState({ current_password: '', new_password: '', new_password_confirmation: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await api.post('/auth/change-password', form)
      toast.success('Contraseña actualizada.')
      setForm({ current_password: '', new_password: '', new_password_confirmation: '' })
    } catch (err) {
      setError(apiError(err))
    } finally {
      setLoading(false)
    }
  }

  if (!user) return null

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold tracking-tight">Mi perfil</h1>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="mb-4 text-sm font-semibold text-zinc-500 dark:text-zinc-400">Datos personales</h2>
          <dl className="space-y-3 text-sm">
            <Row label="Nombre" value={user.full_name} />
            <Row label="Correo" value={user.email} />
            <Row label="Teléfono" value={user.phone || '—'} />
            <Row label="DUI" value={user.dui || '—'} />
            <Row label="Entidad" value={user.tenant?.name || 'Global'} />
            <Row label="Rol" value={user.roles?.map((r) => r.name).join(', ') || '—'} />
          </dl>
        </Card>

        <Card className="p-6">
          <h2 className="mb-4 text-sm font-semibold text-zinc-500 dark:text-zinc-400">Cambiar contraseña</h2>
          <form onSubmit={submit} className="space-y-4">
            <Input id="cp" type="password" label="Contraseña actual" value={form.current_password} onChange={(e) => set('current_password', e.target.value)} required />
            <Input id="np" type="password" label="Nueva contraseña" placeholder="Mín. 8, mayúscula y número" value={form.new_password} onChange={(e) => set('new_password', e.target.value)} required />
            <Input id="npc" type="password" label="Confirmar nueva contraseña" value={form.new_password_confirmation} onChange={(e) => set('new_password_confirmation', e.target.value)} required />
            {error && <div className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">{error}</div>}
            <Button type="submit" loading={loading}>Actualizar contraseña</Button>
          </form>
        </Card>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-zinc-100 pb-2.5 last:border-0 dark:border-zinc-800">
      <dt className="text-zinc-500 dark:text-zinc-400">{label}</dt>
      <dd className="text-right font-medium text-zinc-800 dark:text-zinc-200">{value}</dd>
    </div>
  )
}
