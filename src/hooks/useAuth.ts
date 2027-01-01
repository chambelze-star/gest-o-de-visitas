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

function translateError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login credentials') || m.includes('invalid_credentials')) {
    return 'Email ou palavra-passe incorretos.'
  }
  if (m.includes('email not confirmed')) return 'Confirme o seu email antes de iniciar sessão.'
  if (m.includes('user') && m.includes('not found')) return 'Não existe nenhuma conta com este email.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Demasiadas tentativas. Aguarde um pouco e tente novamente.'
  if (m.includes('password') && m.includes('weak')) return 'A palavra-passe é demasiado fraca.'
  return 'Ocorreu um erro de autenticação.'
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [error, setError] = useState<string | null>(null)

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
      if (u) await loadProfile(u)
      setStatus(u ? 'signedIn' : 'signedOut')
    })()

    const { data } = onAuthStateChange((session) => {
      const u = session?.user ?? null
      setUser(u)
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
    setUser(null)
    setProfile(null)
  }, [])

  const requestPasswordReset = useCallback(async (email: string): Promise<string | null> => {
    const { error } = await sendPasswordReset(email)
    return error ? translateError(error.message) : null
  }, [])

  const changePassword = useCallback(async (newPassword: string): Promise<string | null> => {
    const { error } = await updatePassword(newPassword)
    return error ? translateError(error.message) : null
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
  }
}
