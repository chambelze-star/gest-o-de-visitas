/**
 * Acesso tipado às tabelas do Supabase (metadados e conteúdo cifrado).
 *
 * As tabelas contêm apenas metadados não confidenciais e texto cifrado.
 * Nunca é aqui lida/escrita informação em texto simples das visitas.
 */
import { getSupabase } from './supabase'
import type { RecoveryWrapped } from './crypto'
import type { KeyShareRow, Profile, PublicKeyRow, RecoveryRow, VisitRow } from '../types'

// ---------------------------------------------------------------------------
// Perfis / autorizações
// ---------------------------------------------------------------------------

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await getSupabase()
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle<Profile>()
  if (error) throw error
  return data
}

export async function fetchProfiles(): Promise<Profile[]> {
  const { data, error } = await getSupabase().from('profiles').select('*').returns<Profile[]>()
  if (error) throw error
  return data ?? []
}

// ---------------------------------------------------------------------------
// Chaves públicas dos utilizadores
// ---------------------------------------------------------------------------

export async function fetchPublicKeysForUser(userId: string): Promise<PublicKeyRow[]> {
  const { data, error } = await getSupabase()
    .from('public_keys')
    .select('*')
    .eq('user_id', userId)
    .returns<PublicKeyRow[]>()
  if (error) throw error
  return data ?? []
}

export async function fetchAllPublicKeys(): Promise<PublicKeyRow[]> {
  const { data, error } = await getSupabase().from('public_keys').select('*').returns<PublicKeyRow[]>()
  if (error) throw error
  return data ?? []
}

export async function upsertPublicKey(
  userId: string,
  deviceId: string,
  publicKeyJwk: string,
): Promise<PublicKeyRow> {
  const supabase = getSupabase()
  const { data: existing } = await supabase
    .from('public_keys')
    .select('id')
    .eq('user_id', userId)
    .eq('device_id', deviceId)
    .maybeSingle<{ id: string }>()

  if (existing) {
    const { data, error } = await supabase
      .from('public_keys')
      .update({ public_key_jwk: publicKeyJwk })
      .eq('id', existing.id)
      .select('*')
      .single<PublicKeyRow>()
    if (error) throw error
    return data
  }

  const { data, error } = await supabase
    .from('public_keys')
    .insert({ user_id: userId, device_id: deviceId, public_key_jwk: publicKeyJwk })
    .select('*')
    .single<PublicKeyRow>()
  if (error) throw error
  return data
}

// ---------------------------------------------------------------------------
// Chaves partilhadas (cifradas para cada utilizador)
// ---------------------------------------------------------------------------

export async function fetchMyKeyShare(
  userId: string,
  deviceId: string,
  keyVersion: number,
): Promise<KeyShareRow | null> {
  const { data } = await getSupabase()
    .from('key_shares')
    .select('*')
    .eq('user_id', userId)
    .eq('device_id', deviceId)
    .eq('key_version', keyVersion)
    .maybeSingle<KeyShareRow>()
  return data
}

export async function insertKeyShare(
  userId: string,
  deviceId: string,
  keyVersion: number,
  wrappedKey: string,
): Promise<void> {
  const { error } = await getSupabase()
    .from('key_shares')
    .insert({ user_id: userId, device_id: deviceId, key_version: keyVersion, wrapped_key: wrappedKey })
  if (error) throw error
}

export async function deleteUserKeyShares(userId: string): Promise<void> {
  const { error } = await getSupabase().from('key_shares').delete().eq('user_id', userId)
  if (error) throw error
}

// ---------------------------------------------------------------------------
// Recuperação (chave partilhada cifrada com a frase de recuperação)
// ---------------------------------------------------------------------------

export async function fetchLatestRecovery(): Promise<RecoveryRow | null> {
  const { data } = await getSupabase()
    .from('recovery_keys')
    .select('*')
    .order('key_version', { ascending: false })
    .limit(1)
    .maybeSingle<RecoveryRow>()
  return data
}

export async function insertRecovery(recovery: RecoveryWrapped, keyVersion: number): Promise<void> {
  const { error } = await getSupabase()
    .from('recovery_keys')
    .insert({
      id: keyVersion,
      wrapped_key: recovery.wrapped,
      salt: recovery.salt,
      iterations: recovery.iterations,
      key_version: keyVersion,
    })
  if (error) throw error
}

// ---------------------------------------------------------------------------
// Estado da chave (versão atual)
// ---------------------------------------------------------------------------

export async function fetchKeyVersion(): Promise<number> {
  const { data } = await getSupabase()
    .from('key_state')
    .select('current_key_version')
    .eq('id', 1)
    .maybeSingle<{ current_key_version: number }>()
  return data?.current_key_version ?? 0
}

export async function setKeyVersion(version: number): Promise<void> {
  const { error } = await getSupabase().from('key_state').update({ current_key_version: version }).eq('id', 1)
  if (error) throw error
}

// ---------------------------------------------------------------------------
// Linhas cifradas de visitas (acesso em bruto, usado pela rotação)
// ---------------------------------------------------------------------------

export async function fetchVisitRows(): Promise<VisitRow[]> {
  const { data, error } = await getSupabase().from('visits').select('*').returns<VisitRow[]>()
  if (error) throw error
  return data ?? []
}
