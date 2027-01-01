import { useState } from 'react'
import { Hourglass, KeyRound } from 'lucide-react'
import { Button } from './ui'
import { RecoveryModal } from './RecoveryModal'
import type { useCryptoSession } from '../hooks/useCryptoSession'

export function AwaitAuthorization({ crypto }: { crypto: ReturnType<typeof useCryptoSession> }) {
  const [open, setOpen] = useState(false)
  const fingerprint = crypto.deviceKeys?.fingerprint

  return (
    <div className="mx-auto mt-6 max-w-xl rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
      <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
        <Hourglass className="size-5" />
        <h2 className="text-base font-semibold">A aguardar autorização</h2>
      </div>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
        O seu acesso ainda não foi autorizado pelo administrador. Enquanto isso não acontecer, não
        é possível descodificar os registos de visitas.
      </p>

      {fingerprint ? (
        <div className="mt-4 rounded-lg bg-slate-50 p-4 dark:bg-slate-800/60">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Impressão digital deste dispositivo (partilhe-a com o administrador para confirmar a
            sua identidade):
          </p>
          <code className="mt-1 block select-all break-all font-mono text-sm text-slate-800 dark:text-slate-200">
            {fingerprint}
          </code>
        </div>
      ) : null}

      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <Button variant="secondary" onClick={() => setOpen(true)}>
          <KeyRound className="size-4" />
          Tenho um código de recuperação
        </Button>
      </div>

      <RecoveryModal open={open} onClose={() => setOpen(false)} crypto={crypto} />
    </div>
  )
}
