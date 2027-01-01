// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { buildVisitsXlsx, visitsXlsxFilename } from '../src/lib/xlsx'
import type { Visit } from '../src/types'

function visit(over: Partial<Visit> & { data?: Partial<Visit['data']> } = {}): Visit {
  const { data, ...rest } = over
  return {
    id: 'v1',
    version: 1,
    keyVersion: 1,
    updatedBy: 'u1',
    updatedAt: '2027-01-01T10:00:00Z',
    ...rest,
    data: {
      dataVisita: '2027-01-01',
      nomeCliente: 'Henrique Rocha',
      telefone: '931234567',
      morada: 'Rua da Esquina',
      resultado: 'Comprou',
      observacoes: 'Cliente interessado',
      ...data,
    },
  }
}

/** Lê um ZIP com método "store" (o único usado pela exportação). */
function unzipStored(bytes: Uint8Array) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const decoder = new TextDecoder()
  const entries: Record<string, string> = {}
  let p = 0
  while (p + 4 <= bytes.length && dv.getUint32(p, true) === 0x04034b50) {
    expect(dv.getUint16(p + 8, true)).toBe(0) // método store
    const size = dv.getUint32(p + 18, true)
    const nameLen = dv.getUint16(p + 26, true)
    const extraLen = dv.getUint16(p + 28, true)
    const name = decoder.decode(bytes.subarray(p + 30, p + 30 + nameLen))
    const start = p + 30 + nameLen + extraLen
    entries[name] = decoder.decode(bytes.subarray(start, start + size))
    p = start + size
  }
  return { entries, endOffset: p }
}

describe('buildVisitsXlsx (exportação Excel)', () => {
  it('gera um pacote ZIP/.xlsx com todas as partes necessárias', () => {
    const bytes = buildVisitsXlsx([visit()], new Date(2027, 0, 1, 12, 0, 0))
    // Assinatura ZIP local e End Of Central Directory
    expect(Array.from(bytes.subarray(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04])
    const dv = new DataView(bytes.buffer)
    expect(dv.getUint32(bytes.length - 22, true)).toBe(0x06054b50)
    expect(dv.getUint16(bytes.length - 12, true)).toBe(6) // total de entradas

    const { entries, endOffset } = unzipStored(bytes)
    expect(Object.keys(entries).sort()).toEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      'xl/_rels/workbook.xml.rels',
      'xl/styles.xml',
      'xl/workbook.xml',
      'xl/worksheets/sheet1.xml',
    ])
    expect(endOffset).toBeLessThan(bytes.length)
  })

  it('inclui cabeçalhos e uma linha por visita, com os campos corretos', () => {
    const bytes = buildVisitsXlsx(
      [
        visit(),
        visit({ id: 'v2', data: { nomeCliente: 'Ana Silva', resultado: 'Voltar a contactar', observacoes: 'Linha 1\nLinha 2' } }),
      ],
      new Date(2027, 0, 1),
    )
    const { entries } = unzipStored(bytes)
    const xml = entries['xl/worksheets/sheet1.xml']!

    const doc = new DOMParser().parseFromString(xml, 'application/xml')
    expect(doc.getElementsByTagName('parsererror')).toHaveLength(0)
    const rows = [...doc.getElementsByTagName('row')]
    expect(rows).toHaveLength(3) // cabeçalho + 2 visitas

    const headerTexts = [...rows[0]!.getElementsByTagName('t')].map((t) => t.textContent)
    expect(headerTexts).toEqual([
      'Data da visita',
      'Nome do cliente',
      'Telefone',
      'Morada',
      'Resultado',
      'Observações',
    ])

    const row1 = [...rows[1]!.getElementsByTagName('t')].map((t) => t.textContent)
    expect(row1).toEqual([
      '01/01/2027',
      'Henrique Rocha',
      '931234567',
      'Rua da Esquina',
      'Comprou',
      'Cliente interessado',
    ])

    const row2 = [...rows[2]!.getElementsByTagName('t')].map((t) => t.textContent)
    expect(row2).toEqual(['01/01/2027', 'Ana Silva', '931234567', 'Rua da Esquina', 'Voltar a contactar', 'Linha 1\nLinha 2'])
  })

  it('escapa XML e remove caracteres de controlo inválidos', () => {
    const bytes = buildVisitsXlsx(
      [visit({ data: { nomeCliente: 'João & "Filhos" <Lda>', observacoes: 'ok\u0007 & <fim>' } })],
      new Date(2027, 0, 1),
    )
    const xml = unzipStored(bytes).entries['xl/worksheets/sheet1.xml']!
    expect(xml).toContain('João &amp; &quot;Filhos&quot; &lt;Lda&gt;')
    expect(xml).toContain('ok &amp; &lt;fim&gt;')
    expect(xml).not.toContain('\u0007')
    const doc = new DOMParser().parseFromString(xml, 'application/xml')
    expect(doc.getElementsByTagName('parsererror')).toHaveLength(0)
  })

  it('gera um ficheiro válido mesmo sem registos (só cabeçalho)', () => {
    const bytes = buildVisitsXlsx([], new Date(2027, 0, 1))
    const xml = unzipStored(bytes).entries['xl/worksheets/sheet1.xml']!
    const doc = new DOMParser().parseFromString(xml, 'application/xml')
    expect(doc.getElementsByTagName('row')).toHaveLength(1)
    expect(xml).toContain('<autoFilter ref="A1:F1"/>')
  })

  it('nome do ficheiro usa a data local', () => {
    expect(visitsXlsxFilename(new Date(2027, 0, 5, 23, 30, 0))).toBe('visitas-2027-01-05.xlsx')
    expect(visitsXlsxFilename(new Date(2026, 11, 31, 0, 5, 0))).toBe('visitas-2026-12-31.xlsx')
  })
})
