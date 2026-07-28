import { useEffect, useState } from 'react'
import { Card, Badge, PageLoader } from '../../components/ui/misc'
import { api, apiError } from '../../lib/api'
import { toast } from '../../components/ui/toast'

interface Log {
  id: string
  action: string
  created_at: string
  ip_address: string | null
  user?: { first_name: string; last_name: string; email: string } | null
}

const actionTone = (a: string) =>
  a.includes('blocked') || a.includes('deleted') ? 'red'
  : a.includes('login') || a.includes('created') ? 'green'
  : 'zinc'

export function AuditPage() {
  const [logs, setLogs] = useState<Log[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/admin/audit-logs?per_page=50')
      .then(({ data }) => setLogs(data.data.data))
      .catch((err) => toast.error(apiError(err)))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Auditoría</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Registro de acciones del sistema.</p>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <PageLoader />
        ) : logs.length === 0 ? (
          <div className="py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">Sin registros todavía.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 text-left text-xs uppercase tracking-wide text-zinc-400 dark:border-zinc-800">
                  <th className="px-5 py-3 font-medium">Acción</th>
                  <th className="px-5 py-3 font-medium">Usuario</th>
                  <th className="px-5 py-3 font-medium">IP</th>
                  <th className="px-5 py-3 font-medium">Fecha</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id} className="border-b border-zinc-50 last:border-0 dark:border-zinc-800/60">
                    <td className="px-5 py-3"><Badge tone={actionTone(l.action)}>{l.action}</Badge></td>
                    <td className="px-5 py-3 text-zinc-600 dark:text-zinc-300">{l.user ? `${l.user.first_name} ${l.user.last_name}` : '—'}</td>
                    <td className="px-5 py-3 text-zinc-400">{l.ip_address ?? '—'}</td>
                    <td className="px-5 py-3 text-zinc-400">{new Date(l.created_at).toLocaleString('es-SV')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
