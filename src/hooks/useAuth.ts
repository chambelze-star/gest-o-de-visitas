import { useCallback, useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  getCurrentUser,
  onAuthStateChange,
  sendPasswordReset,
  signInWithPassword as supabaseSignIn,
  signOut as supabaseSignOut,
  updatePassword,
} from '../lib/supabase'
import { fetchProfile } from '../lib/data'
import type { Profile } from '../types'

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn'

/**
 * Sinaliza que a sessão atual veio de uma ligação de recuperação de palavra-passe
 * e que o utilizador ainda tem de definir uma nova palavra-passe. Guardado em
 * sessionStorage para sobreviver a um recarregamento da página.
 */
const RECOVERY_FLAG_KEY = 'visitas-recuperacao-palavra-passe'

function readRecoveryFlag(): boolean {
  try {
    return window.sessionStorage.getItem(RECOVERY_FLAG_KEY) === '1'
  } catch {
    return false
  }
}

function writeRecoveryFlag(active: boolean): void {
  try {
    if (active) window.sessionStorage.setItem(RECOVERY_FLAG_KEY, '1')
    else window.sessionStorage.removeItem(RECOVERY_FLAG_KEY)
  } catch {
    /* sessionStorage indisponível */
  }
}

function translateError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login credentials') || m.includes('invalid_credentials')) {
    return 'Email ou palavra-passe incorretos.'
  }
  if (m.includes('email not confirmed')) return 'Confirme o seu email antes de iniciar sessão.'
  if (m.includes('user') && m.includes('not found')) return 'Não existe nenhuma conta com este email.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Demasiadas tentativas. Aguarde um pouco e tente novamente.'
  if (m.includes('password') && m.includes('weak')) return 'A palavra-passe é demasiado fraca.'
  if (m.includes('should be different')) return 'A nova palavra-passe tem de ser diferente da anterior.'
  return 'Ocorreu um erro de autenticação.'
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [error, setError] = useState<string | null>(null)
  const [passwordRecovery, setPasswordRecovery] = useState<boolean>(readRecoveryFlag)

  const loadProfile = useCallback(async (u: User) => {
    try {
      setProfile(await fetchProfile(u.id))
    } catch {
      setProfile(null)
    }
  }, [])

  useEffect(() => {
    let active = true
    void (async () => {
      const u = await getCurrentUser()
      if (!active) return
      setUser(u)
      if (u) {
        await loadProfile(u)
      } else {
        // Sem sessão não há recuperação pendente.
        writeRecoveryFlag(false)
        setPasswordRecovery(false)
      }
      setStatus(u ? 'signedIn' : 'signedOut')
    })()

    const { data } = onAuthStateChange((event, session) => {
      const u = session?.user ?? null
      setUser(u)
      if (event === 'PASSWORD_RECOVERY' && u) {
        // Chegou através da ligação de recuperação: pedir nova palavra-passe
        // antes de deixar entrar (o E2EE não é afetado).
        writeRecoveryFlag(true)
        setPasswordRecovery(true)
      }
      if (event === 'SIGNED_OUT' || !u) {
        writeRecoveryFlag(false)
        setPasswordRecovery(false)
      }
      if (u) {
        void loadProfile(u)
        setStatus('signedIn')
      } else {
        setProfile(null)
        setStatus('signedOut')
      }
    })

    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [loadProfile])

  const login = useCallback(async (email: string, password: string): Promise<boolean> => {
    setError(null)
    const { error } = await supabaseSignIn(email, password)
    if (error) {
      setError(translateError(error.message))
      return false
    }
    return true
  }, [])

  const logout = useCallback(async () => {
    await supabaseSignOut()
    writeRecoveryFlag(false)
    setPasswordRecovery(false)
    setUser(null)
    setProfile(null)
  }, [])

  const requestPasswordReset = useCallback(async (email: string): Promise<string | null> => {
    const { error } = await sendPasswordReset(email)
    return error ? translateError(error.message) : null
  }, [])

  const changePassword = useCallback(async (newPassword: string): Promise<string | null> => {
    const { error } = await updatePassword(newPassword)
    if (error) return translateError(error.message)
    // Concluída a recuperação (ou alteração normal): deixar de pedir nova palavra-passe.
    writeRecoveryFlag(false)
    setPasswordRecovery(false)
    return null
  }, [])

  const clearError = useCallback(() => setError(null), [])

  return {
    user,
    profile,
    status,
    error,
    login,
    logout,
    requestPasswordReset,
    changePassword,
    clearError,
    isAdmin: profile?.role === 'admin',
    isActive: profile?.is_active === true,
    passwordRecovery,
  }
}
