import { useState } from 'react'
import type { FormEvent } from 'react'
import { KeyRound, Lock, LogOut, Moon, Sun } from 'lucide-react'
import type { useAuth } from '../hooks/useAuth'
import type { Theme } from '../hooks/useTheme'
import { validatePassword, validatePasswordConfirmation } from '../lib/validation'
import { Button, Field, Input } from './ui'
import { BrandMark } from './LoginScreen'

/**
 * Ecrã mostrado quando o utilizador chega através de uma ligação de recuperação
 * de palavra-passe. A alteração restabelece apenas o início de sessão: a chave
 * de cifragem e os dados E2EE não são tocados.
 */
export function SetPasswordScreen({
  auth,
  theme,
  toggleTheme,
}: {
  auth: ReturnType<typeof useAuth>
  theme: Theme
  toggleTheme: () => void
}) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [fieldErrors, setFieldErrors] = useState<{ password?: string; confirmation?: string }>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const pwErr = validatePassword(password)
    const cfErr = validatePasswordConfirmation(password, confirmation)
    setFieldErrors({ password: pwErr, confirmation: cfErr })
    setError(null)
    if (pwErr || cfErr) return
    setBusy(true)
    const err = await auth.changePassword(password)
    setBusy(false)
    if (err) setError(err)
    // Em caso de sucesso, auth.passwordRecovery passa a false e o App entra na aplicação.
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
              Definir nova palavra-passe
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {auth.user?.email ?? '—'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
          <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Introduza a nova palavra-passe para concluir a recuperação de acesso.
            </p>
            <Field label="Nova palavra-passe" htmlFor="new-password" error={fieldErrors.password} hint="Mínimo 8 carateres.">
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </Field>
            <Field
              label="Confirmar palavra-passe"
              htmlFor="confirm-password"
              error={fieldErrors.confirmation}
            >
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                required
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                placeholder="••••••••"
              />
            </Field>

            {error ? (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
                {error}
              </p>
            ) : null}

            <Button type="submit" disabled={busy} className="mt-1">
              <KeyRound className="size-4" />
              {busy ? 'A guardar…' : 'Guardar palavra-passe'}
            </Button>

            <button
              type="button"
              onClick={() => void auth.logout()}
              className="inline-flex items-center justify-center gap-1.5 text-center text-sm text-slate-500 hover:underline dark:text-slate-400"
            >
              <LogOut className="size-3.5" />
              Terminar sessão
            </button>
          </form>
        </div>

        <p className="mt-6 flex items-start gap-2 text-center text-xs text-slate-400 dark:text-slate-500">
          <Lock className="mt-0.5 size-3.5 shrink-0" />
          A palavra-passe protege apenas o início de sessão. Os registos continuam cifrados
          ponta-a-ponta e a chave de cifragem não é alterada.
        </p>
      </div>
    </div>
  )
}
