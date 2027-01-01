import { useEffect, useRef, useState } from 'react'
import { ArrowDownToLine, ChevronDown, KeyRound, LogOut, Moon, Sun } from 'lucide-react'
import type { SyncState } from '../types'
import type { Theme } from '../hooks/useTheme'
import { Badge, IconButton, cn } from './ui'
import { BrandMark } from './LoginScreen'

function SyncBadge({ state, online }: { state: SyncState; online: boolean }) {
  if (!online) {
    return <Badge tone="red">Sem ligação</Badge>
  }
  switch (state) {
    case 'syncing':
      return <Badge tone="amber">A sincronizar…</Badge>
    case 'online':
      return <Badge tone="green">Sincronizado</Badge>
    case 'error':
      return <Badge tone="red">Erro de sincronização</Badge>
    default:
      return <Badge tone="amber">A ligar…</Badge>
  }
}

/**
 * Menu do utilizador (canto superior direito): mostra a conta e dá acesso a
 * “Alterar palavra-passe” e “Terminar sessão”.
 */
function UserMenu({
  email,
  isAdmin,
  logout,
  onChangePassword,
}: {
  email: string
  isAdmin: boolean
  logout: () => void
  onChangePassword: () => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onPointerDown(e: MouseEvent | TouchEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('touchstart', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('touchstart', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const initial = (email.trim()[0] ?? '?').toUpperCase()

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Menu do utilizador"
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-10 items-center gap-2 rounded-lg px-1.5 py-1 text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-full bg-navy text-xs font-bold text-white"
        >
          {initial}
        </span>
        <span className="hidden text-right leading-tight md:block">
          <span className="block max-w-[160px] truncate text-xs font-medium text-slate-900 dark:text-slate-100">
            {email}
          </span>
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
            {isAdmin ? 'Administrador' : 'Membro'}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn('size-4 text-slate-400 transition-transform', open && 'rotate-180')}
        />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Menu do utilizador"
          className="absolute right-0 z-50 mt-2 w-64 rounded-xl bg-white p-1.5 shadow-lg ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700"
        >
          <div className="px-2.5 py-2">
            <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
              {email}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              {isAdmin ? 'Administrador' : 'Membro'}
              {isAdmin ? <Badge tone="navy">Admin</Badge> : null}
            </p>
          </div>
          <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 dark:text-slate-200 dark:hover:bg-slate-800"
            onClick={() => {
              setOpen(false)
              onChangePassword()
            }}
          >
            <KeyRound className="size-4" aria-hidden="true" />
            Alterar palavra-passe
          </button>
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2.5 text-left text-sm font-medium text-rose-600 hover:bg-rose-50 focus-visible:outline-2 dark:text-rose-400 dark:hover:bg-rose-900/30"
            onClick={() => {
              setOpen(false)
              logout()
            }}
          >
            <LogOut className="size-4" aria-hidden="true" />
            Terminar sessão
          </button>
        </div>
      ) : null}
    </div>
  )
}

export function TopBar({
  email,
  isAdmin,
  logout,
  onChangePassword,
  theme,
  toggleTheme,
  online,
  syncState,
  canInstall,
  promptInstall,
}: {
  email: string
  isAdmin: boolean
  logout: () => void
  onChangePassword: () => void
  theme: Theme
  toggleTheme: () => void
  online: boolean
  syncState: SyncState
  canInstall: boolean
  promptInstall: () => void
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <BrandMark className="size-9" />
          <div className="leading-tight">
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Visitas</p>
            <p className="hidden text-xs text-slate-500 dark:text-slate-400 sm:block">
              Gestão de visitas a clientes
            </p>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <span className="hidden sm:inline-flex">
            <SyncBadge state={syncState} online={online} />
          </span>

          {canInstall ? (
            <IconButton label="Instalar aplicação" onClick={promptInstall}>
              <ArrowDownToLine className="size-5" />
            </IconButton>
          ) : null}

          <IconButton label="Alternar tema" onClick={toggleTheme}>
            {theme === 'dark' ? <Sun className="size-5" /> : <Moon className="size-5" />}
          </IconButton>

          <UserMenu
            email={email}
            isAdmin={isAdmin}
            logout={logout}
            onChangePassword={onChangePassword}
          />
        </div>
      </div>
    </header>
  )
}
