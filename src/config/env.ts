/**
 * Configuração de ambiente (build-time, via VITE_*).
 *
 * Apenas chaves PÚBLICAS do Supabase. A anon key é, por design, publicável;
 * a service_role NUNCA deve aparecer aqui nem no repositório.
 */

export interface EnvConfig {
  supabaseUrl: string
  supabaseAnonKey: string
}

export function getEnv(): EnvConfig {
  return {
    supabaseUrl: (import.meta.env.VITE_SUPABASE_URL ?? '').trim(),
    supabaseAnonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
  }
}

export function isSupabaseConfigured(env: EnvConfig): boolean {
  return env.supabaseUrl.startsWith('https://') && env.supabaseAnonKey.length >= 20
}

/** URL de redirecionamento para confirmação de email / recuperação de palavra-passe. */
export function authRedirectUrl(): string {
  return `${window.location.origin}${window.location.pathname}`
}
