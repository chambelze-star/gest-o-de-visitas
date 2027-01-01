import { useState } from 'react'
import type { FormEvent } from 'react'
import { KeyRound, Lock, LogIn, Moon, Sun } from 'lucide-react'
import type { useAuth } from '../hooks/useAuth'
import type { Theme } from '../hooks/useTheme'
import { Button, Field, Input } from './ui'

export function LoginScreen({
  auth,
  theme,
  toggleTheme,
}: {
  auth: ReturnType<typeof useAuth>
  theme: Theme
  toggleTheme: () => void
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [forgot, setForgot] = useState(false)
  const [forgotSent, setForgotSent] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleLogin(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setLocalError(null)
    const ok = await auth.login(email, password)
    setBusy(false)
    if (!ok) setLocalError(auth.error)
  }

  async function handleForgot(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setLocalError(null)
    const err = await auth.requestPasswordReset(email)
    setBusy(false)
    if (err) setLocalError(err)
    else setForgotSent(true)
  }

  return (
    <div className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <button
          type="button"
          onClick={toggleTheme}
          className="absolute right-4 top-4 inline-flex size-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-800"
          aria-label="Alternar tema"
        >
          {theme === 'dark' ? <Sun className="size-5" /> : <Moon className="size-5" />}
        </button>

        <div className="mb-8 flex flex-col items-center gap-3">
          <BrandMark />
          <div className="text-center">
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Gestão de Visitas a Clientes
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Acesso reservado a utilizadores autorizados
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
          {!forgot ? (
            <form onSubmit={handleLogin} className="flex flex-col gap-4">
              <Field label="Email" htmlFor="email">
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nome@empresa.pt"
                />
              </Field>
              <Field label="Palavra-passe" htmlFor="password">
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </Field>

              {localError ? (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
                  {localError}
                </p>
              ) : null}

              <Button type="submit" disabled={busy} className="mt-1">
                <LogIn className="size-4" />
                {busy ? 'A entrar…' : 'Iniciar sessão'}
              </Button>

              <button
                type="button"
                onClick={() => {
                  setForgot(true)
                  setLocalError(null)
                }}
                className="text-center text-sm text-navy hover:underline dark:text-brand"
              >
                Recuperar palavra-passe
              </button>
            </form>
          ) : (
            <form onSubmit={handleForgot} className="flex flex-col gap-4">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Indique o seu email para receber uma ligação de recuperação da palavra-passe.
              </p>
              <Field label="Email" htmlFor="forgot-email">
                <Input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>

              {forgotSent ? (
                <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                  Se existir uma conta, receberá um email com as instruções.
                </p>
              ) : null}
              {localError ? (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
                  {localError}
                </p>
              ) : null}

              <Button type="submit" disabled={busy}>
                <KeyRound className="size-4" />
                Enviar recuperação
              </Button>
              <button
                type="button"
                onClick={() => {
                  setForgot(false)
                  setForgotSent(false)
                  setLocalError(null)
                }}
                className="text-center text-sm text-navy hover:underline dark:text-brand"
              >
                Voltar ao início de sessão
              </button>
            </form>
          )}
        </div>

        <p className="mt-6 flex items-start gap-2 text-center text-xs text-slate-400 dark:text-slate-500">
          <Lock className="mt-0.5 size-3.5 shrink-0" />
          Os dados são cifrados no seu dispositivo e nunca ficam legíveis no servidor.
        </p>
      </div>
    </div>
  )
}

export function BrandMark({ className = 'size-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#1b2a63" />
      <rect x="14" y="14" width="36" height="36" rx="6" fill="#ffffff" />
      <rect x="14" y="14" width="36" height="11" rx="6" fill="#e8a11a" />
      <path d="M14 25h36v2H14z" fill="#e8a11a" />
      <rect x="20" y="32" width="24" height="3" rx="1.5" fill="#b9c0d6" />
      <rect x="20" y="39" width="24" height="3" rx="1.5" fill="#b9c0d6" />
      <rect x="20" y="46" width="15" height="3" rx="1.5" fill="#b9c0d6" />
    </svg>
  )
}
