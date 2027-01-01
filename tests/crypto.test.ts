import { describe, expect, it } from 'vitest'
import {
  buildAad,
  decryptVisit,
  encryptVisit,
  generateRecoveryCode,
  generateSharedKey,
  generateUserKeyPair,
  importPublicKey,
  normalizeRecoveryCode,
  publicKeyFingerprint,
  unwrapSharedKey,
  unwrapSharedKeyFromRecovery,
  wrapSharedKey,
  wrapSharedKeyForRecovery,
} from '../src/lib/crypto'

const PLAIN = {
  dataVisita: '2026-01-01',
  nomeCliente: 'Cliente Exemplo, Lda.',
  telefone: '912 345 678',
  morada: 'Rua das Flores, 123, Lisboa',
  resultado: 'Concluída',
  observacoes: 'Primeira linha\nSegunda linha',
}

describe('AES-256-GCM (registos)', () => {
  it('cifra e decifra preservando os campos', async () => {
    const key = await generateSharedKey()
    const aad = buildAad('id-1', 1, 1)
    const { iv, ciphertext } = await encryptVisit(key, PLAIN, aad)
    const dec = await decryptVisit(key, iv, ciphertext, aad)
    expect(dec).toEqual(PLAIN)
  })

  it('gera IV aleatório e único em cada operação', async () => {
    const key = await generateSharedKey()
    const aad = buildAad('id-1', 1, 1)
    const a = await encryptVisit(key, PLAIN, aad)
    const b = await encryptVisit(key, PLAIN, aad)
    expect(a.iv).not.toBe(b.iv)
    // IV de 96 bits (12 bytes)
    expect(Buffer.from(a.iv, 'base64')).toHaveLength(12)
  })

  it('deteta integridade violada (texto cifrado alterado)', async () => {
    const key = await generateSharedKey()
    const aad = buildAad('id-1', 1, 1)
    const { iv, ciphertext } = await encryptVisit(key, PLAIN, aad)
    // altera o primeiro byte do ciphertext (base64)
    const tampered = `A${ciphertext.slice(1)}`
    await expect(decryptVisit(key, iv, tampered, aad)).rejects.toThrow()
  })

  it('deteta metadados ligados alterados (versão diferente no AAD)', async () => {
    const key = await generateSharedKey()
    const { iv, ciphertext } = await encryptVisit(key, PLAIN, buildAad('id-1', 1, 1))
    await expect(decryptVisit(key, iv, ciphertext, buildAad('id-1', 2, 1))).rejects.toThrow()
  })

  it('não decifra com uma chave errada', async () => {
    const k1 = await generateSharedKey()
    const k2 = await generateSharedKey()
    const aad = buildAad('id-1', 1, 1)
    const { iv, ciphertext } = await encryptVisit(k1, PLAIN, aad)
    await expect(decryptVisit(k2, iv, ciphertext, aad)).rejects.toThrow()
  })
})

describe('RSA-OAEP (distribuição da chave partilhada)', () => {
  it('enrola e desenrola a chave partilhada', async () => {
    const pair = await generateUserKeyPair()
    const shared = await generateSharedKey()
    const wrapped = await wrapSharedKey(shared, await importPublicKey(pair.publicJwk))
    const unwrapped = await unwrapSharedKey(wrapped, pair.privateKey)

    const aad = buildAad('id-1', 1, 1)
    const { iv, ciphertext } = await encryptVisit(unwrapped, PLAIN, aad)
    const dec = await decryptVisit(shared, iv, ciphertext, aad)
    expect(dec).toEqual(PLAIN)
  })

  it('a chave privada de outro utilizador não desenrola', async () => {
    const a = await generateUserKeyPair()
    const b = await generateUserKeyPair()
    const shared = await generateSharedKey()
    const wrapped = await wrapSharedKey(shared, await importPublicKey(a.publicJwk))
    await expect(unwrapSharedKey(wrapped, b.privateKey)).rejects.toThrow()
  })

  it('a impressão digital é determinística', async () => {
    const pair = await generateUserKeyPair()
    const f1 = await publicKeyFingerprint(pair.publicJwk)
    const f2 = await publicKeyFingerprint(pair.publicJwk)
    expect(f1).toBe(f2)
  })
})

describe('Recuperação (PBKDF2 + AES-KW)', () => {
  it('recupera a chave partilhada com o código correto', async () => {
    const shared = await generateSharedKey()
    const code = generateRecoveryCode()
    const passphrase = normalizeRecoveryCode(code)

    const rec = await wrapSharedKeyForRecovery(shared, passphrase, 1000)
    const recovered = await unwrapSharedKeyFromRecovery(rec.wrapped, normalizeRecoveryCode(code), rec.salt, 1000)

    const aad = buildAad('id-1', 1, 1)
    const { iv, ciphertext } = await encryptVisit(recovered, PLAIN, aad)
    const dec = await decryptVisit(shared, iv, ciphertext, aad)
    expect(dec).toEqual(PLAIN)
  })

  it('falha com um código incorreto', async () => {
    const shared = await generateSharedKey()
    const rec = await wrapSharedKeyForRecovery(shared, normalizeRecoveryCode(generateRecoveryCode()), 1000)
    await expect(
      unwrapSharedKeyFromRecovery(rec.wrapped, 'OUTROCODIGOINVALIDOXXXXXXX', rec.salt, 1000),
    ).rejects.toThrow()
  })

  it('o código de recuperação tem 25 carateres normalizados', async () => {
    const code = generateRecoveryCode()
    expect(normalizeRecoveryCode(code)).toHaveLength(25)
    expect(normalizeRecoveryCode(code.toLowerCase() + ' ')).toHaveLength(25)
  })
})
