import axios, { AxiosError } from 'axios'

const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'

export const api = axios.create({
  baseURL,
  headers: { Accept: 'application/json' },
})

const TOKEN_KEY = 'authhub_token'

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setStoredToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

// Inyecta el token Bearer en cada petición.
api.interceptors.request.use((config) => {
  const token = getStoredToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Maneja 401 globalmente: sesión expirada => limpia y redirige a login.
api.interceptors.response.use(
  (res) => res,
  (error: AxiosError) => {
    if (error.response?.status === 401 && getStoredToken()) {
      setStoredToken(null)
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  },
)

/** Extrae un mensaje de error legible desde una respuesta de la API. */
export function apiError(error: unknown): string {
  const err = error as AxiosError<{ message?: string; errors?: Record<string, string[]> }>
  const data = err.response?.data
  if (data?.errors) {
    const first = Object.values(data.errors)[0]
    if (first?.length) return first[0]
  }
  return data?.message || 'Ocurrió un error inesperado. Intenta de nuevo.'
}
