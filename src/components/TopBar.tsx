import { ArrowDownToLine, KeyRound, LogOut, Moon, Sun } from 'lucide-react'
import type { SyncState } from '../types'
import type { Theme } from '../hooks/useTheme'
import { Badge, IconButton } from './ui'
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

          <IconButton label="Alterar palavra-passe" onClick={onChangePassword}>
            <KeyRound className="size-5" />
          </IconButton>

          <IconButton label="Alternar tema" onClick={toggleTheme}>
            {theme === 'dark' ? <Sun className="size-5" /> : <Moon className="size-5" />}
          </IconButton>

          <div className="flex items-center gap-2 rounded-lg px-2 py-1">
            <div className="hidden text-right leading-tight md:block">
              <p className="max-w-[180px] truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                {email}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isAdmin ? 'Administrador' : 'Membro'}
              </p>
            </div>
            {isAdmin ? <Badge tone="navy">Admin</Badge> : null}
          </div>

          <IconButton label="Terminar sessão" onClick={logout} className="text-rose-600 dark:text-rose-400">
            <LogOut className="size-5" />
          </IconButton>
        </div>
      </div>
    </header>
  )
}
