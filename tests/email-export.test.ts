// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { bytesToBase64, EMAIL_FUNCTION } from '../src/lib/emailExport'
import { buildVisitsXlsx } from '../src/lib/xlsx'
import type { Visit } from '../src/types'

const visit: Visit = {
  id: 'v1',
  version: 1,
  keyVersion: 1,
  updatedBy: 'u1',
  updatedAt: '2027-01-01T10:00:00Z',
  data: {
    dataVisita: '2027-01-01',
    nomeCliente: 'Henrique Rocha',
    telefone: '931234567',
    morada: 'Rua da Esquina',
    resultado: 'Comprou',
    observacoes: 'Cliente interessado',
  },
}

describe('emailExport — preparação do anexo', () => {
  it('codifica os bytes em base64 sem perdas', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 251, 252, 253, 254, 255])
    const b64 = bytesToBase64(bytes)
    expect(b64).toBe('AAEC+vv8/f7/')
    expect(Array.from(atob(b64), (c) => c.charCodeAt(0))).toEqual(Array.from(bytes))
  })

  it('o .xlsx em base64 começa por UEsDB (assinatura ZIP esperada pela Edge Function)', () => {
    const b64 = bytesToBase64(buildVisitsXlsx([visit], new Date(2027, 0, 1)))
    expect(b64.startsWith('UEsDB')).toBe(true)
    expect(b64.length % 4).toBe(0)
    expect(/^[A-Za-z0-9+/]+={0,2}$/.test(b64)).toBe(true)
    // Suficientemente pequeno para o limite da função (7 MB em base64)
    expect(b64.length).toBeLessThan(1_000_000)
  })

  it('usa o nome da Edge Function publicado no projeto', () => {
    expect(EMAIL_FUNCTION).toBe('send-visits-email')
  })
})
