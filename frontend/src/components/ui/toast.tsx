import { create } from 'zustand'

type ToastType = 'success' | 'error' | 'info'
interface Toast {
  id: number
  message: string
  type: ToastType
}

interface ToastState {
  toasts: Toast[]
  push: (message: string, type?: ToastType) => void
  remove: (id: number) => void
}

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  push: (message, type = 'info') => {
    const id = Date.now() + Math.random()
    set({ toasts: [...get().toasts, { id, message, type }] })
    window.setTimeout(() => get().remove(id), 4000)
  },
  remove: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}))

// Helper de conveniencia.
export const toast = {
  success: (m: string) => useToastStore.getState().push(m, 'success'),
  error: (m: string) => useToastStore.getState().push(m, 'error'),
  info: (m: string) => useToastStore.getState().push(m, 'info'),
}

const styles: Record<ToastType, string> = {
  success: 'border-emerald-200 bg-white text-emerald-800 dark:border-emerald-500/30 dark:bg-zinc-900 dark:text-emerald-300',
  error: 'border-red-200 bg-white text-red-800 dark:border-red-500/30 dark:bg-zinc-900 dark:text-red-300',
  info: 'border-zinc-200 bg-white text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200',
}

export function ToastContainer() {
  const { toasts, remove } = useToastStore()
  return (
    <div className="fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => remove(t.id)}
          className={`animate-fade-in cursor-pointer rounded-xl border px-4 py-3 text-sm shadow-soft ${styles[t.type]}`}
        >
          {t.message}
        </div>
      ))}
    </div>
  )
}
