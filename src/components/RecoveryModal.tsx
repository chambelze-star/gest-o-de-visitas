import { useState } from 'react'
import type { FormEvent } from 'react'
import { KeyRound } from 'lucide-react'
import { Button, Field, Input, Modal } from './ui'
import type { useCryptoSession } from '../hooks/useCryptoSession'

/** Diálogo para introduzir o código de recuperação e descodificar a chave partilhada. */
export function RecoveryModal({
  open,
  onClose,
  crypto,
}: {
  open: boolean
  onClose: () => void
  crypto: ReturnType<typeof useCryptoSession>
}) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await crypto.recover(code)
      setCode('')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Código de recuperação inválido.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Recuperar acesso com o código"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="recovery-form" disabled={busy}>
            <KeyRound className="size-4" />
            {busy ? 'A verificar…' : 'Descodificar'}
          </Button>
        </>
      }
    >
      <form id="recovery-form" onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field
          label="Código de recuperação"
          htmlFor="recovery-code"
          error={error ?? undefined}
          hint="Formato: XXXXX-XXXXX-XXXXX-XXXXX-XXXXX"
        >
          <Input
            id="recovery-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="XXXXX-XXXXX-XXXXX-XXXXX-XXXXX"
            autoComplete="off"
            spellCheck={false}
            className="font-mono uppercase tracking-widest"
            required
          />
        </Field>
      </form>
    </Modal>
  )
}
