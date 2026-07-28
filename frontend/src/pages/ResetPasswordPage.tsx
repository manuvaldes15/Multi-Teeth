import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AuthShell } from '../components/Layout/AuthShell'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Field'
import { api, apiError } from '../lib/api'
import { toast } from '../components/ui/toast'

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token') || ''
  const email = params.get('email') || ''

  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await api.post('/auth/reset-password', {
        email,
        token,
        password,
        password_confirmation: confirmation,
      })
      toast.success('Contraseña restablecida. Inicia sesión.')
      navigate('/login')
    } catch (err) {
      setError(apiError(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell title="Nueva contraseña" subtitle={email ? `Para ${email}` : 'Elige una contraseña segura'}>
      {!token || !email ? (
        <div className="text-center text-sm text-zinc-500 dark:text-zinc-400">
          Enlace inválido.{' '}
          <Link to="/forgot-password" className="text-accent hover:underline">
            Solicita uno nuevo
          </Link>
          .
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Input
            id="password"
            type="password"
            label="Nueva contraseña"
            placeholder="Mín. 8, mayúscula y número"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Input
            id="confirmation"
            type="password"
            label="Confirmar contraseña"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            required
          />
          {error && (
            <div className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">{error}</div>
          )}
          <Button type="submit" loading={loading} className="w-full">
            Restablecer contraseña
          </Button>
        </form>
      )}
    </AuthShell>
  )
}
