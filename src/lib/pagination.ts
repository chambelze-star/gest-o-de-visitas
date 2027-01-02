/**
 * Paginação no cliente (sobre os registos já filtrados/ordenados em memória).
 */

export const PAGE_SIZES = [10, 25, 50] as const
export const DEFAULT_PAGE_SIZE = PAGE_SIZES[0]

export interface PageResult<T> {
  /** Itens da página pedida (ou da última página válida, se `page` for demasiado alto). */
  items: T[]
  /** Página efetivamente apresentada (1-based, limitada a [1, pageCount]). */
  page: number
  pageCount: number
  pageSize: number
  total: number
  /** Índice (1-based) do primeiro e último item apresentados; 0 quando vazio. */
  from: number
  to: number
}

export function paginate<T>(items: T[], page: number, pageSize: number): PageResult<T> {
  const size = Math.max(1, Math.trunc(pageSize) || DEFAULT_PAGE_SIZE)
  const total = items.length
  const pageCount = Math.max(1, Math.ceil(total / size))
  const current = Math.min(Math.max(1, Math.trunc(page) || 1), pageCount)
  const start = (current - 1) * size
  const slice = items.slice(start, start + size)
  return {
    items: slice,
    page: current,
    pageCount,
    pageSize: size,
    total,
    from: total === 0 ? 0 : start + 1,
    to: total === 0 ? 0 : start + slice.length,
  }
}

/**
 * Entradas da barra de páginas: números e marcadores `'gap'` para elipses.
 * Exemplos: [1,'gap',4,5,6,'gap',10].
 */
export function pageItems(current: number, total: number): Array<number | 'gap'> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  if (current <= 4) return [1, 2, 3, 4, 5, 'gap', total]
  if (current >= total - 3) return [1, 'gap', total - 4, total - 3, total - 2, total - 1, total]
  return [1, 'gap', current - 1, current, current + 1, 'gap', total]
}
