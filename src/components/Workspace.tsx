import { useState } from 'react'
import type { useAuth } from '../hooks/useAuth'
import type { Theme } from '../hooks/useTheme'
import { useCryptoSession } from '../hooks/useCryptoSession'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { useOnline } from '../hooks/useOnline'
import { useVisits } from '../hooks/useVisits'
import { Spinner } from './ui'
import { TopBar } from './TopBar'
import { ChangePasswordModal } from './ChangePasswordModal'
import { SetupCrypto } from './SetupCrypto'
import { AwaitAuthorization } from './AwaitAuthorization'
import { VisitsPage } from './VisitsPage'

export function Workspace({
  auth,
  theme,
  toggleTheme,
}: {
  auth: ReturnType<typeof useAuth>
  theme: Theme
  toggleTheme: () => void
}) {
  const user = auth.user!
  const profile = auth.profile!
  const crypto = useCryptoSession(user, profile)
  const online = useOnline()
  const install = useInstallPrompt()
  const visits = useVisits(crypto.sharedKey, crypto.keyVersion, user.id, crypto.reloadForVersion)
  const [passwordOpen, setPasswordOpen] = useState(false)

  let body: React.ReactNode
  switch (crypto.phase) {
    case 'loading':
      body = <Spinner label="A preparar a cifragem…" />
      break
    case 'error':
      body = (
        <div className="mx-auto mt-10 max-w-md rounded-xl bg-rose-50 p-5 text-sm text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
          <p className="font-semibold">Erro de cifragem</p>
          <p className="mt-1">{crypto.error}</p>
          <p className="mt-2 text-xs">
            Tente terminar sessão e voltar a entrar. Se o problema persistir, contacte o
            administrador.
          </p>
        </div>
      )
      break
    case 'need-setup':
      body = <SetupCrypto crypto={crypto} />
      break
    case 'need-authorization':
      body = <AwaitAuthorization crypto={crypto} />
      break
    case 'ready':
      body = (
        <VisitsPage
          model={visits}
          isAdmin={auth.isAdmin}
          crypto={crypto}
          currentUserId={user.id}
          userEmail={user.email ?? '—'}
        />
      )
      break
  }

  return (
    <div className="min-h-screen">
      <TopBar
        email={user.email ?? '—'}
        isAdmin={auth.isAdmin}
        logout={() => void auth.logout()}
        onChangePassword={() => setPasswordOpen(true)}
        theme={theme}
        toggleTheme={toggleTheme}
        online={online}
        syncState={visits.syncState}
        canInstall={install.canInstall}
        promptInstall={() => void install.promptInstall()}
      />

      {!online ? (
        <div className="bg-amber-100 px-4 py-2 text-center text-sm font-medium text-amber-900 dark:bg-amber-900/30 dark:text-amber-200">
          Sem ligação à Internet. As alterações offline estão desativadas; os dados voltam a
          sincronizar automaticamente quando a ligação for restabelecida.
        </div>
      ) : null}

      <main className="mx-auto max-w-6xl px-3 pb-20 pt-6 sm:px-6">{body}</main>

      <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} auth={auth} />
    </div>
  )
}
