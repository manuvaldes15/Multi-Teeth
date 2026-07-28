import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, Badge, PageLoader } from '../../components/ui/misc'
import { api, apiError } from '../../lib/api'
import { toast } from '../../components/ui/toast'
import { useAuthStore } from '../../stores/authStore'
import { Avatar } from '../clinic/PatientsPage'
import { DENTITION_LABEL, type DentitionType } from '../../lib/clinicalTypes'

interface PortalPatient {
  id: string
  full_name: string
  age: number | null
  photo_url: string | null
  dentition_type: DentitionType
  doctor: string | null
  is_self: boolean
}

export function PortalHomePage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [patients, setPatients] = useState<PortalPatient[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/portal/patients')
      .then(({ data }) => setPatients(data.data))
      .catch((err) => toast.error(apiError(err)))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <PageLoader />

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Hola, {user?.first_name} 👋</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Consulta el estado dental, tratamientos y citas — tuyas y de tus dependientes.
        </p>
      </div>

      {patients.length === 0 ? (
        <Card className="py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">
          Aún no tienes fichas asociadas. Pide a tu clínica que vincule tu cuenta.
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {patients.map((p) => (
            <Card key={p.id} className="p-5 transition-transform hover:-translate-y-0.5">
              <button onClick={() => navigate(`/app/portal/${p.id}`)} className="w-full text-left">
                <div className="flex items-center gap-3">
                  <Avatar url={p.photo_url} name={p.full_name} size={48} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-semibold">{p.full_name}</p>
                      {p.is_self && <Badge tone="indigo">Yo</Badge>}
                    </div>
                    <p className="truncate text-xs text-zinc-400">
                      {p.age != null ? `${p.age} años` : ''} · {DENTITION_LABEL[p.dentition_type]}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">Doctor: {p.doctor ?? 'Sin asignar'}</p>
              </button>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
