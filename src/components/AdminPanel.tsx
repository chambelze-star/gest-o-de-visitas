import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, ShieldCheck, Trash2, UserPlus } from 'lucide-react'
import { getSupabase } from '../lib/supabase'
import { fetchProfiles } from '../lib/data'
import { listPendingAuthorizations } from '../lib/session'
import type { PendingAuthorization } from '../lib/session'
import type { Profile } from '../types'
import { Badge, Button, Field, Input, Modal, Spinner } from './ui'
import { ConfirmDialog } from './ConfirmDialog'
import type { useCryptoSession } from '../hooks/useCryptoSession'

interface AdminUser {
  id: string
  email: string | null
}

type Message = { tone: 'ok' | 'err'; text: string }

const MAX_USERS = 3

function shortId(id: string): string {
  return id.slice(0, 8)
}

export function AdminPanel({
  open,
  onClose,
  crypto,
  currentUserId,
}: {
  open: boolean
  onClose: () => void
  crypto: ReturnType<typeof useCryptoSession>
  currentUserId: string
}) {
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [users, setUsers] = useState<AdminUser[]>([])
  const [pending, setPending] = useState<PendingAuthorization[]>([])
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<Message | null>(null)
  const [authorizeTarget, setAuthorizeTarget] = useState<PendingAuthorization | null>(null)
  const [verified, setVerified] = useState(false)
  const [revokeTarget, setRevokeTarget] = useState<Profile | null>(null)
  const [rotateConfirm, setRotateConfirm] = useState(false)
  const [newCode, setNewCode] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const profs = await fetchProfiles()
      setProfiles(profs)
      const listRes = await getSupabase().functions.invoke('admin-list-users')
      setUsers(listRes.error ? [] : ((listRes.data as { users?: AdminUser[] })?.users ?? []))
      setPending(await listPendingAuthorizations(crypto.keyVersion, profs))
    } catch {
      /* o painel continua utilizável sem dados opcionais */
    } finally {
      setLoading(false)
    }
  }, [crypto.keyVersion])

  useEffect(() => {
    if (open) void refresh()
  }, [open, refresh])

  function emailOf(userId: string): string {
    return users.find((u) => u.id === userId)?.email ?? shortId(userId)
  }

  const activeCount = profiles.filter((p) => p.is_active).length

  async function invite() {
    setBusy('invite')
    setMessage(null)
    const { error } = await getSupabase().functions.invoke('admin-invite', { body: { email } })
    if (error) {
      setMessage({
        tone: 'err',
        text: 'Não foi possível enviar o convite. Verifique se a Edge Function "admin-invite" está publicada (veja o README) ou crie o utilizador no painel do Supabase.',
      })
    } else {
      setMessage({ tone: 'ok', text: `Convite enviado para ${email}.` })
      setEmail('')
    }
    setBusy(null)
  }

  async function doAuthorize() {
    if (!authorizeTarget) return
    setBusy('auth')
    setMessage(null)
    try {
      await crypto.authorizeDevice({
        userId: authorizeTarget.userId,
        deviceId: authorizeTarget.deviceId,
        publicJwk: authorizeTarget.publicJwk,
      })
      setAuthorizeTarget(null)
      setVerified(false)
      await refresh()
    } catch {
      setMessage({ tone: 'err', text: 'Não foi possível autorizar o dispositivo.' })
    }
    setBusy(null)
  }

  async function doRevoke() {
    if (!revokeTarget) return
    setBusy('revoke')
    setMessage(null)
    const { error } = await getSupabase().functions.invoke('admin-revoke', {
      body: { userId: revokeTarget.user_id },
    })
    if (error) {
      setMessage({
        tone: 'err',
        text: 'Não foi possível revogar o utilizador. Verifique a Edge Function "admin-revoke".',
      })
      setBusy(null)
      return
    }
    // Revogação exige uma nova chave para proteger os registos futuros.
    try {
      const res = await crypto.rotate()
      setNewCode(res.recoveryCode)
    } catch {
      setMessage({ tone: 'err', text: 'Utilizador revogado, mas a rotação de chaves falhou. Renove a chave manualmente.' })
    }
    setRevokeTarget(null)
    setBusy(null)
    void refresh()
  }

  async function doRotate() {
    setRotateConfirm(false)
    setBusy('rotate')
    setMessage(null)
    try {
      const res = await crypto.rotate()
      setNewCode(res.recoveryCode)
    } catch {
      setMessage({ tone: 'err', text: 'Não foi possível renovar a chave.' })
    }
    setBusy(null)
  }

  return (
    <Modal open={open} onClose={onClose} title="Administração" wide>
      <div className="flex flex-col gap-6">
        {/* Utilizadores */}
        <section>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Utilizadores autorizados ({activeCount}/{MAX_USERS})
          </h3>
          <ul className="mt-2 divide-y divide-slate-100 rounded-lg ring-1 ring-slate-200 dark:divide-slate-800 dark:ring-slate-800">
            {profiles.map((p) => (
              <li key={p.user_id} className="flex items-center gap-3 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {emailOf(p.user_id)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {p.role === 'admin' ? 'Administrador' : 'Membro'}
                    {!p.is_active ? ' · revogado' : ''}
                  </p>
                </div>
                {p.role === 'admin' ? <Badge tone="navy">Admin</Badge> : null}
                {p.user_id !== currentUserId && p.is_active ? (
                  <Button
                    variant="ghost"
                    className="text-rose-600 dark:text-rose-400"
                    disabled={busy !== null}
                    onClick={() => setRevokeTarget(p)}
                  >
                    <Trash2 className="size-4" />
                    Revogar
                  </Button>
                ) : null}
              </li>
            ))}
            {profiles.length === 0 ? (
              <li className="px-3 py-3 text-sm text-slate-500 dark:text-slate-400">
                A carregar…
              </li>
            ) : null}
          </ul>
        </section>

        {/* Convidar */}
        <section>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Convidar utilizador</h3>
          <div className="mt-2 flex gap-2">
            <Field label="" htmlFor="invite-email">
              <Input
                id="invite-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@empresa.pt"
              />
            </Field>
            <Button
              className="mt-auto"
              disabled={busy !== null || activeCount >= MAX_USERS || !email}
              onClick={() => void invite()}
            >
              <UserPlus className="size-4" />
              Convidar
            </Button>
          </div>
          {activeCount >= MAX_USERS ? (
            <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
              Limite máximo de {MAX_USERS} utilizadores atingido.
            </p>
          ) : null}
        </section>

        {/* Autorizações pendentes */}
        <section>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Dispositivos a aguardar autorização
          </h3>
          {loading ? (
            <Spinner label="A verificar dispositivos…" />
          ) : pending.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Não há dispositivos por autorizar.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {pending.map((d) => (
                <li
                  key={`${d.userId}:${d.deviceId}`}
                  className="flex flex-col gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-sm ring-1 ring-slate-200 dark:bg-slate-800/50 dark:ring-slate-700"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                        {emailOf(d.userId)} · {shortId(d.deviceId)}
                      </p>
                      <code className="block truncate text-xs text-slate-500 dark:text-slate-400">
                        {d.fingerprint}
                      </code>
                    </div>
                    <Button
                      variant="secondary"
                      disabled={busy !== null}
                      onClick={() => {
                        setAuthorizeTarget(d)
                        setVerified(false)
                      }}
                    >
                      Autorizar
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Chaves */}
        <section>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Chaves</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Versão atual da chave: <strong>{crypto.keyVersion}</strong>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              disabled={busy !== null}
              onClick={() => setRotateConfirm(true)}
            >
              <RefreshCw className="size-4" />
              Renovar chave
            </Button>
          </div>
          {newCode ? (
            <div className="mt-3 rounded-lg bg-amber-50 p-3 text-sm dark:bg-amber-900/30">
              <p className="font-medium text-amber-900 dark:text-amber-200">
                Novo código de recuperação (guarde-o agora):
              </p>
              <code className="mt-1 block select-all break-all font-mono text-amber-900 dark:text-amber-200">
                {newCode}
              </code>
              <button
                type="button"
                className="mt-2 text-xs font-medium text-amber-700 underline dark:text-amber-300"
                onClick={() => setNewCode(null)}
              >
                Já guardei
              </button>
            </div>
          ) : null}
        </section>

        {message ? (
          <p
            className={
              message.tone === 'ok'
                ? 'rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                : 'rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
            }
          >
            {message.text}
          </p>
        ) : null}
      </div>

      {/* Confirmar autorização */}
      <Modal
        open={authorizeTarget !== null}
        onClose={() => setAuthorizeTarget(null)}
        title="Confirmar autorização"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAuthorizeTarget(null)}>
              Cancelar
            </Button>
            <Button disabled={!verified || busy !== null} onClick={() => void doAuthorize()}>
              <ShieldCheck className="size-4" />
              Autorizar dispositivo
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Confirme a identidade do utilizador verificando a impressão digital{' '}
          <strong>fora de banda</strong> (por contacto direto) antes de autorizar:
        </p>
        <code className="mt-2 block select-all break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs dark:bg-slate-800">
          {authorizeTarget?.fingerprint}
        </code>
        <label className="mt-3 flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={verified}
            onChange={(e) => setVerified(e.target.checked)}
            className="mt-0.5 size-4 rounded border-slate-300"
          />
          Confirmei a impressão digital com o utilizador.
        </label>
      </Modal>

      {/* Confirmar revogação */}
      <ConfirmDialog
        open={revokeTarget !== null}
        title="Revogar utilizador"
        message={`Vai revogar o acesso de ${revokeTarget ? emailOf(revokeTarget.user_id) : ''}. As sessões serão terminadas e a chave de cifragem será renovada. Os dados que este utilizador já descarregou podem permanecer no seu dispositivo.`}
        confirmLabel="Revogar acesso"
        busy={busy === 'revoke'}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={() => void doRevoke()}
      />

      {/* Confirmar rotação */}
      <ConfirmDialog
        open={rotateConfirm}
        title="Renovar chave"
        message="Vai gerar uma nova chave de cifragem e recifrar todos os registos. Os restantes utilizadores serão atualizados automaticamente. Será mostrado um novo código de recuperação."
        confirmLabel="Renovar"
        tone="primary"
        busy={busy === 'rotate'}
        onCancel={() => setRotateConfirm(false)}
        onConfirm={() => void doRotate()}
      />
    </Modal>
  )
}
