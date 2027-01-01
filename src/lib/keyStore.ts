/**
 * Armazenamento local protegido via IndexedDB.
 *
 * Aqui ficam apenas chaves criptográficas do dispositivo (objetos CryptoKey,
 * guardados como "structured clone" — nunca texto simples) e o identificador
 * do dispositivo. NUNCA são aqui guardados os dados decifrados das visitas.
 */

const DB_NAME = 'gestao-visitas'
const DB_VERSION = 1
const STORE = 'kv'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function withStore<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode)
        const req = fn(tx.objectStore(STORE))
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
        tx.oncomplete = () => db.close()
        tx.onerror = () => {
          db.close()
          reject(tx.error)
        }
      }),
  )
}

export function idbPut(key: string, value: unknown): Promise<void> {
  return withStore('readwrite', (store) => store.put(value, key)).then(() => undefined)
}

export function idbGet<T>(key: string): Promise<T | undefined> {
  return withStore('readonly', (store) => store.get(key) as IDBRequest<T | undefined>)
}

export function idbDelete(key: string): Promise<void> {
  return withStore('readwrite', (store) => store.delete(key)).then(() => undefined)
}

export async function clearAllLocalKeys(): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).clear()
    tx.oncomplete = () => {
      db.close()
      resolve()
    }
    tx.onerror = () => {
      db.close()
      reject(tx.error)
    }
  })
}

// ---------------------------------------------------------------------------
// Chaves específicas da aplicação
// ---------------------------------------------------------------------------

export const KEY_RSA_PRIVATE = 'rsaPrivateKey'
export const KEY_RSA_PUBLIC_JWK = 'rsaPublicJwk'
export const KEY_DEVICE_ID = 'deviceId'
export const KEY_FINGERPRINT = 'rsaPublicFingerprint'

export async function getOrCreateDeviceId(): Promise<string> {
  const existing = await idbGet<string>(KEY_DEVICE_ID)
  if (existing) return existing
  const id = globalThis.crypto.randomUUID()
  await idbPut(KEY_DEVICE_ID, id)
  return id
}

export function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined'
}
