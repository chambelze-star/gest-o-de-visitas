import { getEnv, isSupabaseConfigured } from './config/env'
import { useAuth } from './hooks/useAuth'
import { useTheme } from './hooks/useTheme'
import { Spinner } from './components/ui'
import { LoginScreen } from './components/LoginScreen'
import { NoAccessScreen } from './components/NoAccessScreen'
import { SetupScreen } from './components/SetupScreen'
import { Workspace } from './components/Workspace'

export default function App() {
  const auth = useAuth()
  const { theme, toggle } = useTheme()

  if (!isSupabaseConfigured(getEnv())) {
    return <SetupScreen />
  }

  if (auth.status === 'loading') {
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner label="A verificar a sessão…" />
      </div>
    )
  }

  if (auth.status === 'signedOut') {
    return <LoginScreen auth={auth} theme={theme} toggleTheme={toggle} />
  }

  if (!auth.user || !auth.profile) {
    return <NoAccessScreen auth={auth} />
  }

  if (!auth.isActive) {
    return <NoAccessScreen auth={auth} />
  }

  return <Workspace auth={auth} theme={theme} toggleTheme={toggle} />
}
