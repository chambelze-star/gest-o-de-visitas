import { useCallback, useEffect, useRef, useState } from 'react'
import {
  createVisit,
  decryptRow,
  deleteVisit,
  fetchVisits,
  fetchVisitVersion,
  updateVisit,
} from '../lib/visits'
import { createVisitsChannel } from '../lib/sync'
import type { SyncState, Visit, VisitPlain } from '../types'
import type { UpdateResult } from '../lib/visits'

/** Funde um registo recebido, evitando duplicados e retrocessos de versão. */
function upsertVisit(list: Visit[], incoming: Visit): Visit[] {
  const idx = list.findIndex((v) => v.id === incoming.id)
  if (idx === -1) return [incoming, ...list]
  const existing = list[idx]!
  if (incoming.version < existing.version) return list
  if (incoming.version === existing.version && incoming.updatedAt <= existing.updatedAt) return list
  const next = [...list]
  next[idx] = incoming
  return next
}

export interface UseVisitsApi {
  visits: Visit[]
  loading: boolean
  syncState: SyncState
  failures: number
  add: (plain: VisitPlain) => Promise<Visit>
  edit: (id: string, plain: VisitPlain, expectedVersion: number) => Promise<UpdateResult>
  overwrite: (id: string, plain: VisitPlain) => Promise<UpdateResult>
  remove: (id: string) => Promise<void>
  refresh: () => Promise<void>
}

export function useVisits(
  sharedKey: CryptoKey | null,
  keyVersion: number,
  userId: string,
  onExternalKeyVersion: (version: number) => void,
): UseVisitsApi {
  const [visits, setVisits] = useState<Visit[]>([])
  const [loading, setLoading] = useState(true)
  const [syncState, setSyncState] = useState<SyncState>('connecting')
  const [failures, setFailures] = useState(0)

  const sharedKeyRef = useRef(sharedKey)
  const keyVersionRef = useRef(keyVersion)
  const userIdRef = useRef(userId)
  const onExternalKeyVersionRef = useRef(onExternalKeyVersion)

  useEffect(() => {
    sharedKeyRef.current = sharedKey
  }, [sharedKey])
  useEffect(() => {
    keyVersionRef.current = keyVersion
  }, [keyVersion])
  useEffect(() => {
    userIdRef.current = userId
  }, [userId])
  useEffect(() => {
    onExternalKeyVersionRef.current = onExternalKeyVersion
  }, [onExternalKeyVersion])

  const loadAll = useCallback(async () => {
    const key = sharedKeyRef.current
    if (!key) return
    if (syncState !== 'connecting') setSyncState('syncing')
    try {
      const res = await fetchVisits(key)
      setVisits(res.visits)
      setFailures(res.failures)
      setLoading(false)
      setSyncState('online')
    } catch {
      setSyncState('error')
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Fetch inicial.
  useEffect(() => {
    if (sharedKey) void loadAll()
  }, [sharedKey, loadAll])

  // Refetch ao mudar a versão de chave (rotação).
  useEffect(() => {
    if (sharedKey && keyVersion > 0) void loadAll()
  }, [keyVersion, sharedKey, loadAll])

  // Subscrição em tempo real.
  useEffect(() => {
    if (!sharedKey) return
    const channel = createVisitsChannel({
      onRow: (row) => {
        if (row.key_version !== keyVersionRef.current) {
          // A chave foi renovada noutro dispositivo: pede recarregamento.
          onExternalKeyVersionRef.current(row.key_version)
          return
        }
        const key = sharedKeyRef.current
        if (!key) return
        void decryptRow(row, key)
          .then((plain) => {
            const visit: Visit = {
              id: row.id,
              data: plain,
              version: row.version,
              keyVersion: row.key_version,
              updatedBy: row.updated_by,
              updatedAt: row.updated_at,
            }
            setVisits((prev) => upsertVisit(prev, visit))
          })
          .catch(() => {
            // Conteúdo ilegível (integridade/chave): ignora silenciosamente.
          })
      },
      onDelete: (id) => setVisits((prev) => prev.filter((v) => v.id !== id)),
      onStatus: (status) => {
        if (status === 'SUBSCRIBED') setSyncState('online')
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setSyncState('error')
        else if (status === 'CLOSED') setSyncState('connecting')
      },
    })
    return () => {
      void channel.unsubscribe()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sharedKey])

  const add = useCallback(async (plain: VisitPlain): Promise<Visit> => {
    const key = sharedKeyRef.current
    if (!key) throw new Error('Sem chave ativa.')
    const visit = await createVisit(key, plain, userIdRef.current, keyVersionRef.current)
    setVisits((prev) => upsertVisit(prev, visit))
    return visit
  }, [])

  const edit = useCallback(
    async (id: string, plain: VisitPlain, expectedVersion: number): Promise<UpdateResult> => {
      const key = sharedKeyRef.current
      if (!key) throw new Error('Sem chave ativa.')
      const res = await updateVisit(key, id, plain, expectedVersion, userIdRef.current, keyVersionRef.current)
      if (res.visit) setVisits((prev) => upsertVisit(prev, res.visit!))
      return res
    },
    [],
  )

  const overwrite = useCallback(async (id: string, plain: VisitPlain): Promise<UpdateResult> => {
    const key = sharedKeyRef.current
    if (!key) throw new Error('Sem chave ativa.')
    const latest = await fetchVisitVersion(id)
    if (latest == null) throw new Error('Registo já não existe.')
    const res = await updateVisit(key, id, plain, latest, userIdRef.current, keyVersionRef.current)
    if (res.visit) setVisits((prev) => upsertVisit(prev, res.visit!))
    return res
  }, [])

  const remove = useCallback(async (id: string): Promise<void> => {
    await deleteVisit(id)
    setVisits((prev) => prev.filter((v) => v.id !== id))
  }, [])

  return { visits, loading, syncState, failures, add, edit, overwrite, remove, refresh: loadAll }
}
