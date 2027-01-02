import { describe, expect, it } from 'vitest'
import { filterVisits, formatDate, sortVisits } from '../src/lib/search'
import type { Visit } from '../src/types'

function visit(partial: Partial<Visit> & { id: string }): Visit {
  return {
    data: {
      dataVisita: '2026-01-01',
      nomeCliente: '',
      telefone: '',
      morada: '',
      resultado: '',
      observacoes: '',
      ...partial.data,
    },
    version: 1,
    keyVersion: 1,
    updatedBy: '',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...partial,
  } as Visit
}

const lista: Visit[] = [
  visit({ id: '1', data: { dataVisita: '2026-01-10', nomeCliente: 'Álvaro & Filhos', resultado: 'Concluída', morada: 'Porto' } }),
  visit({ id: '2', data: { dataVisita: '2026-02-01', nomeCliente: 'Beta Unipessoal', resultado: 'Em curso', morada: 'Lisboa' } }),
  visit({ id: '3', data: { dataVisita: '2025-12-15', nomeCliente: 'Carlos Lda.', resultado: 'Reagendada', morada: 'Braga' } }),
]

describe('filterVisits', () => {
  const base = { query: '', dataInicio: '', dataFim: '', nome: '', resultado: '' }

  it('filtra por intervalo de datas', () => {
    const r = filterVisits(lista, { ...base, dataInicio: '2026-01-01', dataFim: '2026-01-31' })
    expect(r.map((v) => v.id)).toEqual(['1'])
  })

  it('filtra por nome (ignora acentos)', () => {
    const r = filterVisits(lista, { ...base, nome: 'alvaro' })
    expect(r.map((v) => v.id)).toEqual(['1'])
  })

  it('filtra por resultado (correspondência exata, ignorando acentos)', () => {
    const r = filterVisits(lista, { ...base, resultado: 'reagendada' })
    expect(r.map((v) => v.id)).toEqual(['3'])
    // Não faz correspondência parcial: "Sim" não apanha "Simples"
    const simNao: Visit[] = [
      visit({ id: 's', data: { nomeCliente: 'A', resultado: 'Sim' } }),
      visit({ id: 'n', data: { nomeCliente: 'B', resultado: 'Não' } }),
      visit({ id: 'x', data: { nomeCliente: 'C', resultado: 'Simples' } }),
    ]
    expect(filterVisits(simNao, { ...base, resultado: 'Sim' }).map((v) => v.id)).toEqual(['s'])
    expect(filterVisits(simNao, { ...base, resultado: 'Não' }).map((v) => v.id)).toEqual(['n'])
  })

  it('pesquisa em todos os campos', () => {
    const r = filterVisits(lista, { ...base, query: 'lisboa' })
    expect(r.map((v) => v.id)).toEqual(['2'])
  })
})

describe('sortVisits', () => {
  it('ordena por nome ignorando acentos e maiúsculas', () => {
    const r = sortVisits(lista, 'nomeCliente', 'asc')
    expect(r.map((v) => v.data.nomeCliente)).toEqual([
      'Álvaro & Filhos',
      'Beta Unipessoal',
      'Carlos Lda.',
    ])
  })

  it('ordena por data descendente', () => {
    const r = sortVisits(lista, 'dataVisita', 'desc')
    expect(r.map((v) => v.id)).toEqual(['2', '1', '3'])
  })
})

describe('formatDate', () => {
  it('formata para o formato português', () => {
    expect(formatDate('2026-01-05')).toBe('05/01/2026')
  })
})
