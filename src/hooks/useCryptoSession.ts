import { useCallback, useEffect, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import * as session from '../lib/session'
import type { AuthorizationTarget, DeviceKeys } from '../lib/session'
import type { Profile } from '../types'

export type CryptoPhase = 'loading' | 'need-setup' | 'need-authorization' | 'ready' | 'error'

// tipo local para o resultado da rotação (evita importar de session.ts)
export type RotateOutcome = {
  newVersion: number
  failures: number
  recoveryCode: string
}

export function useCryptoSession(user: User, profile: Profile) {
  const [phase, setPhase] = useState<CryptoPhase>('loading')
  const [error, setError] = useState<string | null>(null)
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null)
  const [sharedKey, setSharedKey] = useState<CryptoKey | null>(null)
  const [keyVersion, setKeyVersion] = useState(0)

  const keysRef = useRef<DeviceKeys | null>(null)
  const sharedKeyRef = useRef<CryptoKey | null>(null)
  const keyVersionRef = useRef(0)

  const setShared = useCallback((key: CryptoKey | null, version: number) => {
    sharedKeyRef.current = key
    keyVersionRef.current = version
    setSharedKey(key)
    setKeyVersion(version)
  }, [])

  const prime = useCallback(async () => {
    setPhase('loading')
    setError(null)
    try {
      const keys = await session.ensureDeviceKeys()
      keysRef.current = keys
      // Publica sempre a chave pública, para o administrador poder autorizar
      // este dispositivo/utilizador.
      await session.publishMyPublicKey(user.id, keys)

      const version = await session.currentKeyVersion()
      if (version === 0) {
        setKeyVersion(0)
        keyVersionRef.current = 0
        setPhase(profile.role === 'admin' ? 'need-setup' : 'need-authorization')
        return
      }

      const key = await session.loadSharedKey(user.id, keys.deviceId, keys.privateKey, version)
      if (!key) {
        setPhase('need-authorization')
        return
      }
      setShared(key, version)
      setPhase('ready')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao preparar a cifragem.')
      setPhase('error')
    }
  }, [user, profile, setShared])

  useEffect(() => {
    void prime()
    return () => {
      // Limpeza dos segredos em memória quando o componente é desmontado.
      sharedKeyRef.current = null
    }
  }, [prime])

  const bootstrap = useCallback(async (): Promise<string> => {
    setError(null)
    try {
      const keys = keysRef.current
      if (!keys) throw new Error('Chaves do dispositivo não disponíveis.')
      const res = await session.bootstrapSharedKey(user.id, keys)
      setShared(res.sharedKey, res.keyVersion)
      setRecoveryCode(res.recoveryCode)
      // Mantém o ecrã de configuração para mostrar o código de recuperação
      // até o administrador confirmar que o guardou.
      return res.recoveryCode
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao inicializar a cifragem.')
      throw e
    }
  }, [user, setShared])

  const finishSetup = useCallback(() => {
    setPhase('ready')
  }, [])

  const recover = useCallback(
    async (code: string): Promise<void> => {
      setError(null)
      const keys = keysRef.current
      if (!keys) throw new Error('Chaves do dispositivo não disponíveis.')
      const res = await session.recoverFromCode(code, user.id, keys)
      setShared(res.sharedKey, res.keyVersion)
      setPhase('ready')
    },
    [user, setShared],
  )

  const authorizeDevice = useCallback(
    async (target: AuthorizationTarget): Promise<void> => {
      const key = sharedKeyRef.current
      if (!key) throw new Error('Sem chave ativa.')
      await session.authorizeDevice(key, keyVersionRef.current, target)
    },
    [],
  )

  const rotate = useCallback(async (): Promise<RotateOutcome> => {
    const keys = keysRef.current
    const key = sharedKeyRef.current
    if (!keys || !key) throw new Error('Sem chave ativa.')
    const res = await session.rotateSharedKey(key, keys, user.id, keyVersionRef.current)
    setShared(res.newKey, res.newVersion)
    setRecoveryCode(res.recoveryCode)
    return { newVersion: res.newVersion, failures: res.failures, recoveryCode: res.recoveryCode }
  }, [user, setShared])

  const reloadForVersion = useCallback(
    async (version: number): Promise<boolean> => {
      const keys = keysRef.current
      if (!keys) return false
      const key = await session.loadSharedKey(user.id, keys.deviceId, keys.privateKey, version)
      if (key) {
        setShared(key, version)
        return true
      }
      return false
    },
    [user, setShared],
  )

  const clearRecoveryCode = useCallback(() => setRecoveryCode(null), [])

  return {
    phase,
    error,
    recoveryCode,
    clearRecoveryCode,
    sharedKey,
    keyVersion,
    deviceKeys: keysRef.current,
    bootstrap,
    finishSetup,
    recover,
    authorizeDevice,
    rotate,
    reloadForVersion,
  }
}

