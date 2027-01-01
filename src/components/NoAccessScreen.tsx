import { LogOut } from 'lucide-react'
import type { useAuth } from '../hooks/useAuth'
import { Button } from './ui'

export function NoAccessScreen({ auth }: { auth: ReturnType<typeof useAuth> }) {
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Acesso não autorizado
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          A sua conta não tem (ou já não tem) permissão para aceder a esta aplicação. Contacte o
          administrador se considerar que se trata de um erro.
        </p>
        <Button variant="secondary" className="mt-6 w-full" onClick={() => void auth.logout()}>
          <LogOut className="size-4" />
          Terminar sessão
        </Button>
      </div>
    </div>
  )
}
