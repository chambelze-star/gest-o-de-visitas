import { useState } from 'react'
import { Check, Copy, KeyRound, ShieldAlert, ShieldCheck } from 'lucide-react'
import { Button } from './ui'
import type { useCryptoSession } from '../hooks/useCryptoSession'

export function SetupCrypto({ crypto }: { crypto: ReturnType<typeof useCryptoSession> }) {
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [ack, setAck] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function onInit() {
    setBusy(true)
    setErr(null)
    try {
      await crypto.bootstrap()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Ocorreu um erro ao inicializar a cifragem.')
    } finally {
      setBusy(false)
    }
  }

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(crypto.recoveryCode ?? '')
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard indisponível */
    }
  }

  if (crypto.recoveryCode) {
    return (
      <div className="mx-auto mt-6 max-w-xl rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <div className="flex items-center gap-2 text-navy dark:text-brand">
          <ShieldCheck className="size-5" />
          <h2 className="text-base font-semibold">Código de recuperação</h2>
        </div>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Este código é a <strong>única forma</strong> de recuperar o acesso aos dados se perder o
          dispositivo. Guarde-o num local seguro e offline (por exemplo, impresso ou num gestor de
          palavras-passe).
        </p>

        <div className="mt-4 flex items-center gap-2">
          <code
            className="flex-1 select-all break-all rounded-lg bg-slate-100 px-4 py-3 font-mono text-lg font-semibold tracking-wide text-slate-900 dark:bg-slate-800 dark:text-slate-100"
            aria-label="Código de recuperação"
          >
            {crypto.recoveryCode}
          </code>
          <Button variant="secondary" onClick={() => void onCopy()} className="px-3">
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          </Button>
        </div>

        <div className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-200">
          <p className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" />
            Se perder este código e o dispositivo, os dados ficam definitivamente inacessíveis —
            nem o administrador os consegue recuperar.
          </p>
        </div>

        <label className="mt-4 flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={ack}
            onChange={(e) => setAck(e.target.checked)}
            className="mt-0.5 size-4 rounded border-slate-300"
          />
          Guardei o código num local seguro.
        </label>

        <Button className="mt-4 w-full" disabled={!ack} onClick={crypto.finishSetup}>
          Concluir configuração
        </Button>
      </div>
    )
  }

  return (
    <div className="mx-auto mt-6 max-w-xl rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
      <div className="flex items-center gap-2 text-navy dark:text-brand">
        <KeyRound className="size-5" />
        <h2 className="text-base font-semibold">Inicializar a cifragem</h2>
      </div>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
        Como administrador, é o primeiro passo. Será gerada a chave que protege todos os registos
        de visitas, bem como um <strong>código de recuperação</strong> para guardar em segurança.
      </p>

      {err ? (
        <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
          {err}
        </p>
      ) : null}

      <Button className="mt-4 w-full" disabled={busy} onClick={() => void onInit()}>
        <KeyRound className="size-4" />
        {busy ? 'A gerar chaves…' : 'Inicializar cifragem'}
      </Button>
    </div>
  )
}
