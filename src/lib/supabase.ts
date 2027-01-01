/**
 * Cliente Supabase (inicialização) e helpers de autenticação.
 *
 * Só usa a chave pública "anon". A service_role nunca é usada no frontend —
 * operações administrativas (convites, revogação de sessões) passam por
 * Edge Functions (ver `supabase/functions/`).
 */
import { createClient } from '@supabase/supabase-js'
import type { AuthChangeEvent, Session, SupabaseClient, User } from '@supabase/supabase-js'
import { authRedirectUrl, getEnv } from '../config/env'

let _client: SupabaseClient | null = null

export function getSupabase(): SupabaseClient {
  if (_client) return _client
  const env = getEnv()
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    throw new Error('Supabase não configurado. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.')
  }
  _client = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
    realtime: {
      params: { eventsPerSecond: 10 },
    },
  })
  return _client
}

export async function getCurrentUser(): Promise<User | null> {
  const { data } = await getSupabase().auth.getUser()
  return data.user ?? null
}

export async function getCurrentSession(): Promise<Session | null> {
  const { data } = await getSupabase().auth.getSession()
  return data.session ?? null
}

export async function signInWithPassword(email: string, password: string) {
  return getSupabase().auth.signInWithPassword({ email, password })
}

export async function signOut() {
  return getSupabase().auth.signOut()
}

export async function sendPasswordReset(email: string) {
  return getSupabase().auth.resetPasswordForEmail(email, { redirectTo: authRedirectUrl() })
}

export async function updatePassword(newPassword: string) {
  return getSupabase().auth.updateUser({ password: newPassword })
}

export function onAuthStateChange(
  callback: (event: AuthChangeEvent, session: Session | null) => void,
) {
  return getSupabase().auth.onAuthStateChange((event, session) => callback(event, session))
}

/** Resolve o email do utilizador a partir do token JWT da sessão (sem chamadas extra). */
export function currentUserEmail(user: User | null): string {
  return user?.email ?? '—'
}
