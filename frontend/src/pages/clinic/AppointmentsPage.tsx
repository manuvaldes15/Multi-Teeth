import { useEffect, useState, useCallback } from 'react'
import { Card, Badge, PageLoader } from '../../components/ui/misc'
import { Button } from '../../components/ui/Button'
import { api, apiError } from '../../lib/api'
import { toast } from '../../components/ui/toast'
import { useAuthStore } from '../../stores/authStore'
import { AppointmentFormModal } from '../../components/clinic/AppointmentFormModal'
import { AppointmentDetailModal } from '../../components/clinic/AppointmentDetailModal'
import type { Appointment, AppointmentStatus } from '../../lib/clinicalTypes'
import { APPOINTMENT_STATUS_LABEL, money } from '../../lib/clinicalTypes'

export const apptTone: Record<AppointmentStatus, 'zinc' | 'amber' | 'green' | 'red' | 'indigo'> = {
  scheduled: 'amber', confirmed: 'indigo', completed: 'green', cancelled: 'red',
}

const timeFmt = (iso: string) => new Date(iso).toLocaleTimeString('es-SV', { hour: '2-digit', minute: '2-digit' })
const dayFmt = (iso: string) => new Date(iso).toLocaleDateString('es-SV', { weekday: 'long', day: 'numeric', month: 'long' })

export function AppointmentsPage() {
  const { hasPermission } = useAuthStore()
  const canCreate = hasPermission('appointments.create')
  const canManage = hasPermission('appointments.manage')

  const [appts, setAppts] = useState<Appointment[]>([])
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try { const { data } = await api.get('/clinic/appointments'); setAppts(data.data) }
    catch (err) { toast.error(apiError(err)) } finally { setLoading(false) }
  }, [])

  useEffect(() => { void load() }, [load])

  if (loading) return <PageLoader />

  const groups: Record<string, Appointment[]> = {}
  appts.forEach((a) => { const d = a.starts_at.slice(0, 10); (groups[d] ??= []).push(a) })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Citas</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Agenda de la clínica.</p>
        </div>
        {canCreate && <Button onClick={() => setCreateOpen(true)}>+ Nueva cita</Button>}
      </div>

      {appts.length === 0 ? (
        <Card className="py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">No hay citas agendadas.</Card>
      ) : (
        <div className="space-y-6">
          {Object.entries(groups).map(([day, list]) => (
            <div key={day}>
              <h2 className="mb-2 text-sm font-semibold capitalize text-zinc-500 dark:text-zinc-400">{dayFmt(day + 'T00:00:00')}</h2>
              <div className="space-y-2">
                {list.map((a) => (
                  <Card key={a.id} className="flex cursor-pointer flex-wrap items-center gap-4 p-4 transition-colors hover:border-accent/40" >
                    <button onClick={() => setDetailId(a.id)} className="flex flex-1 flex-wrap items-center gap-4 text-left">
                      <div className="w-24 shrink-0 text-center">
                        <p className="text-sm font-semibold tabular-nums">{timeFmt(a.starts_at)}</p>
                        <p className="text-xs text-zinc-400 tabular-nums">{timeFmt(a.ends_at)}</p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{a.patient}</p>
                        <p className="text-xs text-zinc-400">{a.reason || 'Sin motivo'} · {a.doctor ?? 'Sin doctor'}</p>
                      </div>
                      {Number(a.estimated_cost) > 0 && <span className="text-sm font-semibold tabular-nums">{money(a.estimated_cost)}</span>}
                      {a.synced && <span title="Sincronizada con Google Calendar" className="text-xs text-emerald-500">✓ Calendar</span>}
                      <Badge tone={apptTone[a.status]}>{APPOINTMENT_STATUS_LABEL[a.status]}</Badge>
                    </button>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <AppointmentFormModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={load} />
      <AppointmentDetailModal appointmentId={detailId} open={!!detailId} onClose={() => setDetailId(null)} onChanged={load} canManage={canManage} />
    </div>
  )
}
