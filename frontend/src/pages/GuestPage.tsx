import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { Card, Badge } from '../components/ui/misc'
import { Button } from '../components/ui/Button'
import { ThemeToggle } from '../components/ThemeToggle'
import type { Tenant } from '../lib/types'

export function GuestPage() {
  const [tenants, setTenants] = useState<Tenant[]>([])

  useEffect(() => {
    api.get('/public/tenants').then(({ data }) => setTenants(data.data)).catch(() => {})
  }, [])

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent text-sm font-bold text-white">A</div>
          <span className="text-[15px] font-semibold tracking-tight">AUTH-HUB</span>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link to="/login"><Button size="sm" variant="secondary">Iniciar sesión</Button></Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-16">
        <div className="animate-fade-in max-w-2xl">
          <Badge tone="indigo">Acceso público</Badge>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">
            Autenticación multi-tenant, lista para cualquier proyecto.
          </h1>
          <p className="mt-4 text-lg text-zinc-500 dark:text-zinc-400">
            AUTH-HUB centraliza el inicio de sesión, la gestión de usuarios y los roles dinámicos de tus
            entidades. Esta vista es de solo lectura y no requiere registro.
          </p>
          <div className="mt-8 flex gap-3">
            <Link to="/login"><Button>Entrar al sistema</Button></Link>
            <Link to="/register"><Button variant="secondary">Crear cuenta</Button></Link>
          </div>
        </div>

        <div className="mt-16">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-400">Entidades activas</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tenants.map((t) => (
              <Card key={t.id} className="p-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">{t.name}</h3>
                  <Badge tone="green">{t.status}</Badge>
                </div>
                <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">{t.users_count ?? 0} usuario(s) registrados</p>
              </Card>
            ))}
            {tenants.length === 0 && <p className="text-sm text-zinc-400">Cargando entidades…</p>}
          </div>
        </div>
      </main>
    </div>
  )
}
