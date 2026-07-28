import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'
import { Card, Badge } from '../components/ui/misc'
import { api } from '../lib/api'
import type { Appointment } from '../lib/clinicalTypes'
import { APPOINTMENT_STATUS_LABEL } from '../lib/clinicalTypes'
import { apptTone } from './clinic/AppointmentsPage'

const timeFmt = (iso: string) => new Date(iso).toLocaleTimeString('es-SV', { hour: '2-digit', minute: '2-digit' })

export function DashboardPage() {
  const { user, hasPermission } = useAuthStore()
  const [today, setToday] = useState<Appointment[]>([])
  const [upcoming, setUpcoming] = useState<Appointment[]>([])
  const canAppts = hasPermission('appointments.view')

  useEffect(() => {
    if (!canAppts) return
    api.get('/clinic/appointments/dashboard').then(({ data }) => {
      setToday(data.data.today)
      setUpcoming(data.data.upcoming)
    }).catch(() => {})
  }, [canAppts])

  if (!user) return null
  const roleLabel = user.roles?.map((r) => r.name).join(', ') || '—'

  return (
    <div className="space-y-8">
      {user.tenant?.banner_url && (
        <div className="relative -mt-2 h-36 overflow-hidden rounded-2xl sm:h-44">
          <img src={user.tenant.banner_url} alt="" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          <div className="absolute bottom-4 left-5 flex items-center gap-3">
            {user.tenant.logo_url && <img src={user.tenant.logo_url} alt="" className="h-12 w-12 rounded-xl border-2 border-white/80 object-cover" />}
            <span className="text-lg font-semibold text-white drop-shadow">{user.tenant.name}</span>
          </div>
        </div>
      )}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Hola, {user.first_name} 👋</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          {user.tenant?.name ? `${user.tenant.name} · ` : ''}{roleLabel}
        </p>
      </div>

      {canAppts && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">Citas de hoy</h2>
              <Link to="/app/appointments" className="text-xs text-accent hover:underline">Ver todas</Link>
            </div>
            {today.length === 0 ? (
              <p className="py-6 text-center text-sm text-zinc-400">No tienes citas para hoy.</p>
            ) : (
              <div className="space-y-2">
                {today.map((a) => (
                  <div key={a.id} className="flex items-center gap-3 rounded-xl border border-zinc-100 p-3 dark:border-zinc-800">
                    <span className="w-14 text-sm font-semibold tabular-nums">{timeFmt(a.starts_at)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{a.patient}</p>
                      <p className="truncate text-xs text-zinc-400">{a.reason || 'Sin motivo'}</p>
                    </div>
                    <Badge tone={apptTone[a.status]}>{APPOINTMENT_STATUS_LABEL[a.status]}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="mb-4 text-sm font-semibold text-zinc-500 dark:text-zinc-400">Próximas citas</h2>
            {upcoming.length === 0 ? (
              <p className="py-6 text-center text-sm text-zinc-400">Nada próximamente.</p>
            ) : (
              <div className="space-y-2">
                {upcoming.map((a) => (
                  <div key={a.id} className="flex items-center gap-3 rounded-xl border border-zinc-100 p-3 dark:border-zinc-800">
                    <span className="w-24 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      {new Date(a.starts_at).toLocaleDateString('es-SV', { day: '2-digit', month: 'short' })} · {timeFmt(a.starts_at)}
                    </span>
                    <p className="min-w-0 flex-1 truncate text-sm font-medium">{a.patient}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      <Card className="p-6">
        <h2 className="mb-4 text-sm font-semibold text-zinc-500 dark:text-zinc-400">Tu sesión</h2>
        <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          <Field label="Nombre completo" value={user.full_name} />
          <Field label="Correo" value={user.email} />
          <Field label="Entidad / Clínica" value={user.tenant?.name ?? 'Global'} />
          <Field label="Último acceso" value={user.last_login_at ? new Date(user.last_login_at).toLocaleString('es-SV') : '—'} />
        </dl>
      </Card>
    </div>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-zinc-400">{label}</dt>
      <dd className="mt-1 text-sm font-medium text-zinc-800 dark:text-zinc-200">{value}</dd>
    </div>
  )
}
