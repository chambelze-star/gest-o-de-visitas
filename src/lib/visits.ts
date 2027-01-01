/**
 * Repositório de visitas: cifra/decifra no cliente e acede à tabela `visits`
 * (que contém apenas texto cifrado). A decifragem falha (lança erro) se o
 * conteúdo ou os metadados ligados (id/versão/chave) tiverem sido alterados.
 */
import { getSupabase } from './supabase'
import * as cr from './crypto'
import type { Visit, VisitPlain, VisitRow } from '../types'

export function decryptRow(row: VisitRow, sharedKey: CryptoKey): Promise<VisitPlain> {
  const aad = cr.buildAad(row.id, row.version, row.key_version)
  return cr.decryptVisit(sharedKey, row.iv, row.ciphertext, aad)
}

async function encryptRow(
  sharedKey: CryptoKey,
  id: string,
  version: number,
  keyVersion: number,
  plain: VisitPlain,
): Promise<{ ciphertext: string; iv: string }> {
  const aad = cr.buildAad(id, version, keyVersion)
  return cr.encryptVisit(sharedKey, plain, aad)
}

export function toVisitRow(
  id: string,
  plain: VisitPlain,
  version: number,
  keyVersion: number,
  userId: string,
): Visit {
  return {
    id,
    data: plain,
    version,
    keyVersion,
    updatedBy: userId,
    updatedAt: new Date().toISOString(),
  }
}

export interface FetchResult {
  visits: Visit[]
  failures: number
}

/** Fetch inicial + decifragem de todos os registos. */
export async function fetchVisits(sharedKey: CryptoKey): Promise<FetchResult> {
  const { data, error } = await getSupabase()
    .from('visits')
    .select('*')
    .order('updated_at', { ascending: false })
    .returns<VisitRow[]>()
  if (error) throw error

  const visits: Visit[] = []
  let failures = 0
  for (const row of data ?? []) {
    try {
      const plain = await decryptRow(row, sharedKey)
      visits.push({
        id: row.id,
        data: plain,
        version: row.version,
        keyVersion: row.key_version,
        updatedBy: row.updated_by,
        updatedAt: row.updated_at,
      })
    } catch {
      // Integridade violada ou chave incorreta: não expor o conteúdo.
      failures += 1
    }
  }
  return { visits, failures }
}

export async function createVisit(
  sharedKey: CryptoKey,
  plain: VisitPlain,
  userId: string,
  keyVersion: number,
): Promise<Visit> {
  const id = cr.randomId()
  const version = 1
  const { ciphertext, iv } = await encryptRow(sharedKey, id, version, keyVersion, plain)
  const updatedAt = new Date().toISOString()
  const { error } = await getSupabase().from('visits').insert({
    id,
    ciphertext,
    iv,
    key_version: keyVersion,
    version,
    updated_by: userId,
    updated_at: updatedAt,
  })
  if (error) throw error
  return { id, data: plain, version, keyVersion, updatedBy: userId, updatedAt }
}

export interface UpdateResult {
  visit?: Visit
  conflict?: boolean
}

/** Edição otimista com deteção de conflitos (WHERE version = expectedVersion). */
export async function updateVisit(
  sharedKey: CryptoKey,
  id: string,
  plain: VisitPlain,
  expectedVersion: number,
  userId: string,
  keyVersion: number,
): Promise<UpdateResult> {
  const newVersion = expectedVersion + 1
  const { ciphertext, iv } = await encryptRow(sharedKey, id, newVersion, keyVersion, plain)
  const updatedAt = new Date().toISOString()
  const { data, error } = await getSupabase()
    .from('visits')
    .update({ ciphertext, iv, key_version: keyVersion, version: newVersion, updated_by: userId, updated_at: updatedAt })
    .eq('id', id)
    .eq('version', expectedVersion)
    .select('*')
    .returns<VisitRow[]>()
  if (error) throw error
  if (!data || data.length === 0) return { conflict: true }
  const row = data[0]!
  return {
    visit: {
      id: row.id,
      data: plain,
      version: row.version,
      keyVersion: row.key_version,
      updatedBy: row.updated_by,
      updatedAt: row.updated_at,
    },
  }
}

export async function deleteVisit(id: string): Promise<void> {
  const { error } = await getSupabase().from('visits').delete().eq('id', id)
  if (error) throw error
}

/** Última versão conhecida de um registo (para resolução de conflitos). */
export async function fetchVisitVersion(id: string): Promise<number | null> {
  const { data, error } = await getSupabase()
    .from('visits')
    .select('version')
    .eq('id', id)
    .maybeSingle<{ version: number }>()
  if (error) throw error
  return data?.version ?? null
}
