/**
 * Motor de sincronização em tempo real (Supabase Realtime sobre WebSockets).
 *
 * Modelo Fetch + Publish/Subscribe:
 *  - Fetch inicial dos registos (com decifragem local);
 *  - Subscrição a `postgres_changes` na tabela `visits`;
 *  - Reconexão automática e novo Fetch após restabelecer a ligação.
 */
import { getSupabase } from './supabase'
import type { RealtimeChannel } from '@supabase/supabase-js'
import type { VisitRow } from '../types'

export type ChannelStatus = 'SUBSCRIBED' | 'CHANNEL_ERROR' | 'TIMED_OUT' | 'CLOSED'

export interface VisitChangeHandlers {
  onRow: (row: VisitRow) => void
  onDelete: (id: string) => void
  onStatus: (status: ChannelStatus) => void
}

export function createVisitsChannel(handlers: VisitChangeHandlers): RealtimeChannel {
  const supabase = getSupabase()
  const channel = supabase.channel('visits-realtime', {
    config: { broadcast: { self: false } },
  })

  channel
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'visits' },
      (payload) => {
        if (payload.eventType === 'DELETE') {
          const oldId = payload.old ? String((payload.old as { id?: string }).id ?? '') : ''
          if (oldId) handlers.onDelete(oldId)
        } else if (payload.new) {
          handlers.onRow(payload.new as unknown as VisitRow)
        }
      },
    )
    .subscribe((status) => {
      handlers.onStatus(status as ChannelStatus)
    })

  return channel
}
