import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthShell } from '../components/Layout/AuthShell'
import { Button } from '../components/ui/Button'
import { Input, Select } from '../components/ui/Field'
import { useAuthStore } from '../stores/authStore'
import { api, apiError } from '../lib/api'
import type { Tenant } from '../lib/types'

export function RegisterPage() {
  const { register, loading } = useAuthStore()
  const navigate = useNavigate()
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    password_confirmation: '',
    tenant_slug: '',
    phone: '',
  })
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/public/tenants').then(({ data }) => {
      setTenants(data.data)
      if (data.data[0]) setForm((f) => ({ ...f, tenant_slug: data.data[0].slug }))
    })
  }, [])

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      await register(form)
      navigate('/app')
    } catch (err) {
      setError(apiError(err))
    }
  }

  return (
    <AuthShell
      title="Crea tu cuenta"
      subtitle="Regístrate en la entidad correspondiente"
      footer={
        <>
          ¿Ya tienes cuenta?{' '}
          <Link to="/login" className="font-medium text-accent hover:underline">
            Inicia sesión
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Input id="first_name" label="Nombre" value={form.first_name} onChange={(e) => set('first_name', e.target.value)} required />
          <Input id="last_name" label="Apellido" value={form.last_name} onChange={(e) => set('last_name', e.target.value)} required />
        </div>
        <Select id="tenant_slug" label="Entidad" value={form.tenant_slug} onChange={(e) => set('tenant_slug', e.target.value)} required>
          {tenants.map((t) => (
            <option key={t.id} value={t.slug}>
              {t.name}
            </option>
          ))}
        </Select>
        <Input id="email" type="email" label="Correo electrónico" value={form.email} onChange={(e) => set('email', e.target.value)} required />
        <Input id="phone" label="Teléfono (opcional)" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
        <Input id="password" type="password" label="Contraseña" placeholder="Mín. 8, mayúscula y número" value={form.password} onChange={(e) => set('password', e.target.value)} required />
        <Input id="password_confirmation" type="password" label="Confirmar contraseña" value={form.password_confirmation} onChange={(e) => set('password_confirmation', e.target.value)} required />

        {error && (
          <div className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">{error}</div>
        )}

        <Button type="submit" loading={loading} className="w-full">
          Crear cuenta
        </Button>
      </form>
    </AuthShell>
  )
}
