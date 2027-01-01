/**
 * Pesquisa, filtragem e ordenação — executadas exclusivamente no cliente,
 * sobre dados já decifrados (nunca no servidor, onde só existe texto cifrado).
 */
import type { SortDirection, SortKey, Visit, VisitsFilter } from '../types'

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export function filterVisits(visits: Visit[], filter: VisitsFilter): Visit[] {
  const q = normalize(filter.query.trim())
  const nome = normalize(filter.nome.trim())
  const resultado = normalize(filter.resultado.trim())

  return visits.filter((v) => {
    if (filter.dataInicio && v.data.dataVisita < filter.dataInicio) return false
    if (filter.dataFim && v.data.dataVisita > filter.dataFim) return false
    if (nome && !normalize(v.data.nomeCliente).includes(nome)) return false
    if (resultado && !normalize(v.data.resultado).includes(resultado)) return false
    if (q) {
      const haystack = normalize(
        [v.data.nomeCliente, v.data.morada, v.data.telefone, v.data.resultado, v.data.observacoes].join(' '),
      )
      if (!haystack.includes(q)) return false
    }
    return true
  })
}

const COLLATOR = new Intl.Collator('pt-PT', { sensitivity: 'base', numeric: true })

export function sortVisits(visits: Visit[], key: SortKey, dir: SortDirection): Visit[] {
  return [...visits].sort((a, b) => {
    let cmp: number
    switch (key) {
      case 'dataVisita':
        cmp = a.data.dataVisita.localeCompare(b.data.dataVisita)
        break
      case 'nomeCliente':
        cmp = COLLATOR.compare(a.data.nomeCliente, b.data.nomeCliente)
        break
      case 'resultado':
        cmp = COLLATOR.compare(a.data.resultado, b.data.resultado)
        break
      case 'updatedAt':
        cmp = a.updatedAt.localeCompare(b.updatedAt)
        break
      default:
        cmp = 0
    }
    if (cmp === 0) cmp = a.id.localeCompare(b.id)
    return dir === 'asc' ? cmp : -cmp
  })
}

/** Formata uma data ISO para apresentação em português europeu. */
export function formatDate(iso: string): string {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-')
  if (!y || !m || !d) return iso
  return `${d}/${m}/${y}`
}
