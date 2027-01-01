import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { KeyRound } from 'lucide-react'
import type { useAuth } from '../hooks/useAuth'
import { validatePassword, validatePasswordConfirmation } from '../lib/validation'
import { Button, Field, Input, Modal } from './ui'

/** Diálogo para um utilizador autenticado alterar a sua própria palavra-passe. */
export function ChangePasswordModal({
  open,
  onClose,
  auth,
}: {
  open: boolean
  onClose: () => void
  auth: ReturnType<typeof useAuth>
}) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [fieldErrors, setFieldErrors] = useState<{ password?: string; confirmation?: string }>({})
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) {
      setPassword('')
      setConfirmation('')
      setFieldErrors({})
      setError(null)
      setDone(false)
      setBusy(false)
    }
  }, [open])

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
    if (err) {
      setError(err)
      return
    }
    setDone(true)
    setPassword('')
    setConfirmation('')
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Alterar palavra-passe"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Fechar
          </Button>
          <Button type="submit" form="change-password-form" disabled={busy}>
            <KeyRound className="size-4" />
            {busy ? 'A guardar…' : 'Guardar'}
          </Button>
        </>
      }
    >
      <form id="change-password-form" onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          A alteração da palavra-passe restabelece apenas o início de sessão. Os dados continuam
          cifrados ponta-a-ponta e a chave de cifragem não é alterada.
        </p>
        <Field
          label="Nova palavra-passe"
          htmlFor="change-new-password"
          error={fieldErrors.password}
          hint="Mínimo 8 carateres."
        >
          <Input
            id="change-new-password"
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
          htmlFor="change-confirm-password"
          error={fieldErrors.confirmation}
        >
          <Input
            id="change-confirm-password"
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
        {done ? (
          <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
            Palavra-passe alterada com sucesso.
          </p>
        ) : null}
      </form>
    </Modal>
  )
}
