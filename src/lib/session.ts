/**
 * Orquestração do ciclo de vida das chaves criptográficas (E2EE).
 *
 * Inclui: criar o par de chaves do dispositivo, publicar a chave pública,
 * inicializar a chave partilhada (primeiro arranque do administrador),
 * autorizar dispositivos, recuperar acesso com o código de recuperação e
 * renovar (recifrar) as chaves quando um utilizador é revogado.
 */
import * as cr from './crypto'
import * as data from './data'
import { getSupabase } from './supabase'
import {
  KEY_FINGERPRINT,
  KEY_RSA_PRIVATE,
  KEY_RSA_PUBLIC_JWK,
  getOrCreateDeviceId,
  idbGet,
  idbPut,
} from './keyStore'
import { decryptRow } from './visits'
import type { Profile, PublicKeyRow } from '../types'

export interface DeviceKeys {
  privateKey: CryptoKey
  publicJwk: JsonWebKey
  deviceId: string
  fingerprint: string
}

export interface AuthorizationTarget {
  userId: string
  deviceId: string
  publicJwk: JsonWebKey
}

/** Garante que o dispositivo tem um par RSA (gera e guarda em IndexedDB se necessário). */
export async function ensureDeviceKeys(): Promise<DeviceKeys> {
  const deviceId = await getOrCreateDeviceId()
  const privateKey = await idbGet<CryptoKey>(KEY_RSA_PRIVATE)
  const publicJwk = await idbGet<JsonWebKey>(KEY_RSA_PUBLIC_JWK)
  const fingerprint = await idbGet<string>(KEY_FINGERPRINT)

  if (privateKey && publicJwk && fingerprint) {
    return { privateKey, publicJwk, deviceId, fingerprint }
  }

  const pair = await cr.generateUserKeyPair()
  const fp = await cr.publicKeyFingerprint(pair.publicJwk)
  await idbPut(KEY_RSA_PRIVATE, pair.privateKey)
  await idbPut(KEY_RSA_PUBLIC_JWK, pair.publicJwk)
  await idbPut(KEY_FINGERPRINT, fp)
  return { privateKey: pair.privateKey, publicJwk: pair.publicJwk, deviceId, fingerprint: fp }
}

export function jsonToPublicJwk(json: string): JsonWebKey {
  return JSON.parse(json) as JsonWebKey
}

/** Publica/atualiza a chave pública deste utilizador para este dispositivo. */
export async function publishMyPublicKey(userId: string, keys: DeviceKeys): Promise<PublicKeyRow> {
  return data.upsertPublicKey(userId, keys.deviceId, JSON.stringify(keys.publicJwk))
}

export function currentKeyVersion(): Promise<number> {
  return data.fetchKeyVersion()
}

/** Tenta desenrolar a chave partilhada para este utilizador/dispositivo. */
export async function loadSharedKey(
  userId: string,
  deviceId: string,
  privateKey: CryptoKey,
  keyVersion: number,
): Promise<CryptoKey | null> {
  const share = await data.fetchMyKeyShare(userId, deviceId, keyVersion)
  if (!share) return null
  return cr.unwrapSharedKey(share.wrapped_key, privateKey)
}

export interface BootstrapResult {
  sharedKey: CryptoKey
  recoveryCode: string
  keyVersion: number
}

/**
 * Primeiro arranque (só administrador, quando ainda não existe chave):
 * gera a chave partilhada + código de recuperação e distribui a chave para o
 * próprio administrador e para a recuperação.
 */
export async function bootstrapSharedKey(userId: string, keys: DeviceKeys): Promise<BootstrapResult> {
  const sharedKey = await cr.generateSharedKey()
  const recoveryCode = cr.generateRecoveryCode()
  const passphrase = cr.normalizeRecoveryCode(recoveryCode)

  const myWrapped = await cr.wrapSharedKey(sharedKey, await cr.importPublicKey(keys.publicJwk))
  const recoveryWrapped = await cr.wrapSharedKeyForRecovery(sharedKey, passphrase)

  await getSupabase().auth.getUser() // garante sessão válida antes de escrever
  await data.insertKeyShare(userId, keys.deviceId, 1, myWrapped)
  await data.insertRecovery(recoveryWrapped, 1)
  await data.setKeyVersion(1)

  return { sharedKey, recoveryCode, keyVersion: 1 }
}

/** Administrador autoriza um utilizador/dispositivo a ler a chave partilhada. */
export async function authorizeDevice(
  sharedKey: CryptoKey,
  keyVersion: number,
  target: AuthorizationTarget,
): Promise<void> {
  const publicKey = await cr.importPublicKey(target.publicJwk)
  const wrapped = await cr.wrapSharedKey(sharedKey, publicKey)
  await data.insertKeyShare(target.userId, target.deviceId, keyVersion, wrapped)
}

/** Código de recuperação -> chave partilhada (e reautorização deste dispositivo). */
export async function recoverFromCode(
  code: string,
  userId: string,
  keys: DeviceKeys,
): Promise<{ sharedKey: CryptoKey; keyVersion: number }> {
  const passphrase = cr.normalizeRecoveryCode(code)
  if (passphrase.length !== 25) {
    throw new Error('Código de recuperação inválido (deve ter 25 carateres).')
  }
  const recovery = await data.fetchLatestRecovery()
  if (!recovery) throw new Error('Não foi encontrada nenhuma chave de recuperação.')

  const sharedKey = await cr.unwrapSharedKeyFromRecovery(
    recovery.wrapped_key,
    passphrase,
    recovery.salt,
    recovery.iterations,
  )
  const wrapped = await cr.wrapSharedKey(sharedKey, await cr.importPublicKey(keys.publicJwk))
  await data.insertKeyShare(userId, keys.deviceId, recovery.key_version, wrapped)
  return { sharedKey, keyVersion: recovery.key_version }
}

export interface RotateResult {
  newKey: CryptoKey
  recoveryCode: string
  newVersion: number
  failures: number
}

/**
 * Rotação de chaves (revogação de utilizador ou renovação periódica):
 * gera uma nova chave partilhada, recifra todos os registos, distribui a nova
 * chave apenas pelos utilizadores ainda autorizados e atualiza a recuperação.
 */
export async function rotateSharedKey(
  oldKey: CryptoKey,
  keys: DeviceKeys,
  userId: string,
  currentVersion: number,
): Promise<RotateResult> {
  const newKey = await cr.generateSharedKey()
  const recoveryCode = cr.generateRecoveryCode()
  const passphrase = cr.normalizeRecoveryCode(recoveryCode)
  const newVersion = currentVersion + 1

  // 1) Recifrar todos os registos.
  const rows = await data.fetchVisitRows()
  let failures = 0
  for (const row of rows) {
    try {
      const plain = await decryptRow(row, oldKey)
      const version = row.version + 1
      const aad = cr.buildAad(row.id, version, newVersion)
      const encrypted = await cr.encryptVisit(newKey, plain, aad)
      await getSupabase()
        .from('visits')
        .update({
          ciphertext: encrypted.ciphertext,
          iv: encrypted.iv,
          key_version: newVersion,
          version,
          updated_by: userId,
          updated_at: new Date().toISOString(),
        })
        .eq('id', row.id)
    } catch {
      failures += 1
    }
  }

  // 2) Distribuir a nova chave pelos utilizadores ainda ativos.
  const profiles = await data.fetchProfiles()
  for (const profile of profiles) {
    if (!profile.is_active) continue
    if (profile.user_id === userId) {
      // o próprio administrador
      const wrappedSelf = await cr.wrapSharedKey(newKey, await cr.importPublicKey(keys.publicJwk))
      await data.insertKeyShare(userId, keys.deviceId, newVersion, wrappedSelf)
      continue
    }
    const publicKeys = await data.fetchPublicKeysForUser(profile.user_id)
    for (const pk of publicKeys) {
      const wrapped = await cr.wrapSharedKey(newKey, await cr.importPublicKey(jsonToPublicJwk(pk.public_key_jwk)))
      await data.insertKeyShare(profile.user_id, pk.device_id, newVersion, wrapped)
    }
  }

  // 3) Atualizar a recuperação e a versão de chave.
  const recoveryWrapped = await cr.wrapSharedKeyForRecovery(newKey, passphrase)
  await data.insertRecovery(recoveryWrapped, newVersion)
  await data.setKeyVersion(newVersion)

  return { newKey, recoveryCode, newVersion, failures }
}

/** Devolve a lista de alvos de autorização pendentes (devices sem chave). */
export interface PendingAuthorization {
  userId: string
  email: string | null
  deviceId: string
  publicJwk: JsonWebKey
  fingerprint: string
}

export async function listPendingAuthorizations(
  keyVersion: number,
  knownProfiles: Profile[],
): Promise<PendingAuthorization[]> {
  const publicKeys = await data.fetchAllPublicKeys()
  const { data: shares } = await getSupabase()
    .from('key_shares')
    .select('*')
    .eq('key_version', keyVersion)

  const shareIds = new Set(
    (shares ?? []).map((s: { user_id: string; device_id: string }) => `${s.user_id}:${s.device_id}`),
  )
  const profileMap = new Map(knownProfiles.map((p) => [p.user_id, p]))

  const pending: PendingAuthorization[] = []
  for (const pk of publicKeys) {
    const profile = profileMap.get(pk.user_id)
    if (!profile) continue
    if (!profile.is_active) continue
    if (shareIds.has(`${pk.user_id}:${pk.device_id}`)) continue
    pending.push({
      userId: pk.user_id,
      email: null,
      deviceId: pk.device_id,
      publicJwk: jsonToPublicJwk(pk.public_key_jwk),
      fingerprint: await cr.publicKeyFingerprint(jsonToPublicJwk(pk.public_key_jwk)),
    })
  }
  return pending
}
