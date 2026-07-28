import type { ReactNode } from 'react'
import { ThemeToggle } from '../ThemeToggle'

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 dark:bg-zinc-950">
      <div className="flex items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent text-sm font-bold text-white">A</div>
          <span className="text-[15px] font-semibold tracking-tight">AUTH-HUB</span>
        </div>
        <ThemeToggle />
      </div>

      <div className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="animate-scale-in w-full max-w-sm">
          <div className="mb-7 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">{title}</h1>
            {subtitle && <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">{subtitle}</p>}
          </div>
          <div className="rounded-2xl border border-zinc-200/70 bg-white p-6 shadow-soft dark:border-zinc-800 dark:bg-zinc-900">
            {children}
          </div>
          {footer && <div className="mt-5 text-center text-sm text-zinc-500 dark:text-zinc-400">{footer}</div>}
        </div>
      </div>
    </div>
  )
}
