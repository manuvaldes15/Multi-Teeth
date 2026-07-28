import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Card, Badge } from '../components/ui/misc'
import { Button } from '../components/ui/Button'
import { api, apiError } from '../lib/api'
import { toast } from '../components/ui/toast'
import { useAuthStore } from '../stores/authStore'
import type { CalendarStatus } from '../lib/clinicalTypes'

export function SettingsPage() {
  const { hasPermission } = useAuthStore()
  const [params, setParams] = useSearchParams()
  const [status, setStatus] = useState<CalendarStatus | null>(null)
  const [loading, setLoading] = useState(false)

  const canCalendar = hasPermission('calendar.connect')

  const loadStatus = async () => {
    if (!canCalendar) return
    try { const { data } = await api.get('/clinic/calendar/status'); setStatus(data.data) } catch { /* ignore */ }
  }

  useEffect(() => { void loadStatus() }, [])
  useEffect(() => {
    const c = params.get('calendar')
    if (c === 'connected') { toast.success('Google Calendar conectado.'); void loadStatus() }
    if (c === 'error') toast.error('No se pudo conectar Google Calendar.')
    if (c) { params.delete('calendar'); setParams(params, { replace: true }) }
  }, []) // eslint-disable-line

  const connect = async () => {
    setLoading(true)
    try {
      const { data } = await api.post('/clinic/calendar/connect')
      window.location.href = data.data.url
    } catch (err) { toast.error(apiError(err)); setLoading(false) }
  }
  const disconnect = async () => {
    try { await api.delete('/clinic/calendar/disconnect'); toast.success('Desconectado.'); void loadStatus() }
    catch (err) { toast.error(apiError(err)) }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Ajustes</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Integraciones y preferencias de tu cuenta.</p>
      </div>

      {canCalendar && (
        <Card className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-xl dark:bg-accent/20">📅</div>
              <div>
                <h2 className="font-semibold">Google Calendar</h2>
                <p className="mt-0.5 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
                  Conecta tu cuenta para que tus citas se creen automáticamente en tu calendario.
                </p>
                <div className="mt-2">
                  {!status?.configured ? (
                    <Badge tone="amber">No configurado en el servidor</Badge>
                  ) : status?.connected ? (
                    <Badge tone="green">Conectado{status.email ? ` · ${status.email}` : ''}</Badge>
                  ) : (
                    <Badge tone="zinc">No conectado</Badge>
                  )}
                </div>
              </div>
            </div>
            <div>
              {status?.configured && (status.connected
                ? <Button variant="secondary" onClick={disconnect}>Desconectar</Button>
                : <Button onClick={connect} loading={loading}>Conectar</Button>)}
            </div>
          </div>
          {!status?.configured && (
            <div className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
              Para habilitarlo, agrega <code>GOOGLE_CLIENT_ID</code> y <code>GOOGLE_CLIENT_SECRET</code> en el servidor
              (proyecto de Google Cloud con "Google Calendar API" y URI de redirección
              <code> /api/calendar/google/callback</code>). Las citas funcionan igual sin esto.
            </div>
          )}
        </Card>
      )}
    </div>
  )
}
