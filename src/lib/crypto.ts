/**
 * Criptografia ponta-a-ponta com a Web Crypto API (não reimplementa algoritmos).
 *
 * Esquema:
 *  - Chave partilhada de grupo: AES-256-GCM (não exportável, só em memória).
 *  - Par RSA-OAEP-256 (2048) por utilizador, para distribuir a chave partilhada.
 *  - Cada registo é cifrado com AES-256-GCM (IV aleatório de 96 bits, único).
 *  - AAD liga o texto cifrado ao id + versão + versão de chave (integridade).
 *  - Recuperação: PBKDF2(SHA-256) -> AES-KW, para envolver a chave partilhada.
 */
import type { VisitPlain } from '../types'

// Redundância para funcionar tanto no navegador como em Node (testes).
const webCrypto = globalThis.crypto
const subtle = webCrypto.subtle

/** Bytes apoiados num ArrayBuffer (exigido pelos tipos BufferSource do Web Crypto). */
type Bytes = Uint8Array<ArrayBuffer>

// ---------------------------------------------------------------------------
// Codificação
// ---------------------------------------------------------------------------

export function utf8ToBytes(str: string): Bytes {
  return new TextEncoder().encode(str) as Bytes
}

export function bytesToUtf8(bytes: Uint8Array<ArrayBuffer>): string {
  return new TextDecoder().decode(bytes)
}

export function bytesToBase64(bytes: Uint8Array<ArrayBuffer>): string {
  let bin = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(bin)
}

export function base64ToBytes(b64: string): Bytes {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

export function randomBytes(n: number): Bytes {
  const b = new Uint8Array(n)
  webCrypto.getRandomValues(b)
  return b
}

export function randomId(): string {
  return webCrypto.randomUUID()
}

// ---------------------------------------------------------------------------
// Chave partilhada (AES-GCM)
// ---------------------------------------------------------------------------

export function generateSharedKey(): Promise<CryptoKey> {
  // A chave partilhada tem de ser "extractable" para poder ser envolvida
  // (RSA-OAEP p/ utilizadores, AES-KW p/ recuperação) e redistribuída.
  return subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
}

// ---------------------------------------------------------------------------
// Par de chaves do utilizador (RSA-OAEP-256, 2048 bits)
// ---------------------------------------------------------------------------

export interface UserKeyPair {
  publicKey: CryptoKey
  privateKey: CryptoKey
  publicJwk: JsonWebKey
}

export async function generateUserKeyPair(): Promise<UserKeyPair> {
  const pair = await subtle.generateKey(
    { name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['wrapKey', 'unwrapKey'],
  )
  const publicJwk = await subtle.exportKey('jwk', pair.publicKey)
  return { publicKey: pair.publicKey, privateKey: pair.privateKey, publicJwk }
}

export async function importPublicKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return subtle.importKey('jwk', jwk, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['wrapKey'])
}

export async function wrapSharedKey(sharedKey: CryptoKey, recipientPublicKey: CryptoKey): Promise<string> {
  const wrapped = await subtle.wrapKey('raw', sharedKey, recipientPublicKey, { name: 'RSA-OAEP' })
  return bytesToBase64(new Uint8Array(wrapped))
}

export async function unwrapSharedKey(wrappedB64: string, privateKey: CryptoKey): Promise<CryptoKey> {
  const wrapped = base64ToBytes(wrappedB64)
  return subtle.unwrapKey(
    'raw',
    wrapped,
    privateKey,
    { name: 'RSA-OAEP' },
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt'],
  )
}

// ---------------------------------------------------------------------------
// Autenticidade da chave pública (impressão digital para verificação "fora de banda")
// ---------------------------------------------------------------------------

export async function publicKeyFingerprint(jwk: JsonWebKey): Promise<string> {
  const canon = JSON.stringify({ kty: jwk.kty, n: jwk.n, e: jwk.e })
  const digest = await subtle.digest('SHA-256', utf8ToBytes(canon))
  return bytesToBase64(new Uint8Array(digest))
}

// ---------------------------------------------------------------------------
// Cifragem/decifragem de registos (AES-256-GCM + AAD)
// ---------------------------------------------------------------------------

export function buildAad(id: string, version: number, keyVersion: number): Uint8Array<ArrayBuffer> {
  return utf8ToBytes(`visitas:v1:${id}:${version}:${keyVersion}`)
}

export interface EncryptedVisit {
  iv: string
  ciphertext: string
}

export async function encryptVisit(
  key: CryptoKey,
  plain: VisitPlain,
  aad: Uint8Array<ArrayBuffer>,
): Promise<EncryptedVisit> {
  const iv = randomBytes(12)
  const data = utf8ToBytes(JSON.stringify(plain))
  // AES-GCM devolve ciphertext + tag (16 bytes) concatenados.
  const enc = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, data)
  return { iv: bytesToBase64(iv), ciphertext: bytesToBase64(new Uint8Array(enc)) }
}

export async function decryptVisit(
  key: CryptoKey,
  ivB64: string,
  ciphertextB64: string,
  aad: Uint8Array<ArrayBuffer>,
): Promise<VisitPlain> {
  const iv = base64ToBytes(ivB64)
  const ct = base64ToBytes(ciphertextB64)
  const dec = await subtle.decrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, ct)
  return JSON.parse(bytesToUtf8(new Uint8Array(dec))) as VisitPlain
}

// ---------------------------------------------------------------------------
// Recuperação (PBKDF2 -> AES-KW)
// ---------------------------------------------------------------------------

const DEFAULT_PBKDF2_ITERATIONS = 600_000

export interface RecoveryWrapped {
  wrapped: string
  salt: string
  iterations: number
}

function deriveRecoveryKey(passphrase: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  return subtle
    .importKey('raw', utf8ToBytes(passphrase), 'PBKDF2', false, ['deriveKey'])
    .then((baseKey) =>
      subtle.deriveKey(
        { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
        baseKey,
        { name: 'AES-KW', length: 256 },
        false,
        ['wrapKey', 'unwrapKey'],
      ),
    )
}

export async function wrapSharedKeyForRecovery(
  sharedKey: CryptoKey,
  passphrase: string,
  iterations: number = DEFAULT_PBKDF2_ITERATIONS,
): Promise<RecoveryWrapped> {
  const salt = randomBytes(16)
  const wrapKey = await deriveRecoveryKey(passphrase, salt, iterations)
  const wrapped = await subtle.wrapKey('raw', sharedKey, wrapKey, { name: 'AES-KW' })
  return { wrapped: bytesToBase64(new Uint8Array(wrapped)), salt: bytesToBase64(salt), iterations }
}

export async function unwrapSharedKeyFromRecovery(
  wrappedB64: string,
  passphrase: string,
  saltB64: string,
  iterations: number,
): Promise<CryptoKey> {
  const salt = base64ToBytes(saltB64)
  const wrapKey = await deriveRecoveryKey(passphrase, salt, iterations)
  const wrapped = base64ToBytes(wrappedB64)
  return subtle.unwrapKey(
    'raw',
    wrapped,
    wrapKey,
    { name: 'AES-KW' },
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt'],
  )
}

export function defaultPbkdf2Iterations(): number {
  return DEFAULT_PBKDF2_ITERATIONS
}

// ---------------------------------------------------------------------------
// Código de recuperação
// ---------------------------------------------------------------------------

// Alfabeto Crockford base32 (sem I, L, O, U) para evitar ambiguidade.
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

export function generateRecoveryCode(): string {
  const b = randomBytes(25)
  const groups: string[] = []
  for (let g = 0; g < 5; g++) {
    let s = ''
    for (let i = 0; i < 5; i++) s += CROCKFORD[b[g * 5 + i]! % 32]!
    groups.push(s)
  }
  return groups.join('-')
}

export function normalizeRecoveryCode(input: string): string {
  return input.toUpperCase().replace(/[^0-9A-Z]/g, '')
}
