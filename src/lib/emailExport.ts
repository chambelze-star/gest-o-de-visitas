/**
 * Envio da grelha (Excel) por email para o endereço da própria conta.
 *
 * O ficheiro `.xlsx` é gerado no cliente (ver `xlsx.ts`) e enviado em base64
 * para a Edge Function `send-visits-email`, que:
 *  - valida a sessão do utilizador e o perfil ativo;
 *  - usa SEMPRE o email da conta autenticada como destinatário (nunca um email
 *    enviado pelo cliente);
 *  - envia o anexo através do fornecedor configurado nos secrets
 *    (`BREVO_API_KEY` ou `RESEND_API_KEY` + `EMAIL_FROM`).
 *
 * O ficheiro contém os dados em texto simples (fora do E2EE): a interface
 * mostra um aviso claro antes de enviar.
 */
import { FunctionsHttpError, FunctionsRelayError } from '@supabase/supabase-js'
import type { Visit } from '../types'
import { getSupabase } from './supabase'
import { buildVisitsXlsx, visitsXlsxFilename } from './xlsx'

export const EMAIL_FUNCTION = 'send-visits-email'

/** Codifica bytes em base64, em blocos (evita rebentar a pilha em ficheiros grandes). */
export function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(bin)
}

export interface EmailSendResult {
  email: string
  count: number
}

/** Gera o `.xlsx` e pede à Edge Function que o envie para o email da conta. */
export async function emailVisitsXlsx(
  visits: Visit[],
  when: Date = new Date(),
): Promise<EmailSendResult> {
  const bytes = buildVisitsXlsx(visits, when)
  const filename = visitsXlsxFilename(when)
  const contentBase64 = bytesToBase64(bytes)

  const { data, error } = await getSupabase().functions.invoke(EMAIL_FUNCTION, {
    body: { filename, contentBase64, count: visits.length },
  })

  if (error) {
    let message = 'Não foi possível enviar o email.'
    const response =
      error instanceof FunctionsHttpError || error instanceof FunctionsRelayError
        ? error.context
        : null
    if (response) {
      if (response.status === 404) {
        // Função ainda não publicada no projeto Supabase.
        message = 'O serviço de envio de emails ainda não está publicado. Contacte o administrador.'
      } else if (response.status === 401) {
        message = 'A sessão expirou. Volte a iniciar sessão.'
      } else {
        try {
          const payload = (await response.json()) as { error?: unknown }
          if (typeof payload?.error === 'string' && payload.error.trim()) message = payload.error
          else message = `Não foi possível enviar o email (erro ${response.status}). Tente novamente.`
        } catch {
          message = `Não foi possível enviar o email (erro ${response.status}). Tente novamente.`
        }
      }
    } else {
      message =
        'Não foi possível contactar o serviço de email. Verifique a ligação e tente novamente; se o problema persistir, o serviço pode ainda não estar publicado.'
    }
    throw new Error(message)
  }

  const result = (data ?? {}) as { to?: unknown }
  return { email: typeof result.to === 'string' ? result.to : '', count: visits.length }
}
