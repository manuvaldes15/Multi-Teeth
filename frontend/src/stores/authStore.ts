import { create } from 'zustand'
import { api, getStoredToken, setStoredToken } from '../lib/api'
import type { User } from '../lib/types'

interface LoginPayload {
  email: string
  password: string
  tenant_slug?: string
}

interface AuthState {
  user: User | null
  token: string | null
  loading: boolean
  initialized: boolean
  login: (payload: LoginPayload) => Promise<void>
  register: (payload: Record<string, string>) => Promise<void>
  logout: () => Promise<void>
  hydrate: () => Promise<void>
  setUser: (user: User) => void
  hasPermission: (slug: string) => boolean
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: getStoredToken(),
  loading: false,
  initialized: false,

  login: async (payload) => {
    set({ loading: true })
    try {
      const { data } = await api.post('/auth/login', payload)
      setStoredToken(data.data.token)
      set({ user: data.data.user, token: data.data.token })
    } finally {
      set({ loading: false })
    }
  },

  register: async (payload) => {
    set({ loading: true })
    try {
      const { data } = await api.post('/auth/register', payload)
      setStoredToken(data.data.token)
      set({ user: data.data.user, token: data.data.token })
    } finally {
      set({ loading: false })
    }
  },

  logout: async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      // ignoramos errores de red al cerrar sesión
    }
    setStoredToken(null)
    set({ user: null, token: null })
  },

  // Rehidrata la sesión al cargar la app si hay token guardado.
  hydrate: async () => {
    const token = getStoredToken()
    if (!token) {
      set({ initialized: true })
      return
    }
    try {
      const { data } = await api.get('/auth/me')
      set({ user: data.data.user, token })
    } catch {
      setStoredToken(null)
      set({ user: null, token: null })
    } finally {
      set({ initialized: true })
    }
  },

  setUser: (user) => set({ user }),

  hasPermission: (slug) => {
    const user = get().user
    if (!user) return false
    if (user.is_system_admin) return true
    return (user.permissions ?? []).includes(slug)
  },
}))
