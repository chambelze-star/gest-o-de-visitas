import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { PAGE_SIZES, pageItems } from '../lib/pagination'
import { IconButton, Select, cn } from './ui'

/** Barra de paginação da tabela de visitas. */
export function Pagination({
  page,
  pageCount,
  pageSize,
  total,
  from,
  to,
  onPageChange,
  onPageSizeChange,
}: {
  page: number
  pageCount: number
  pageSize: number
  total: number
  from: number
  to: number
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
}) {
  if (total === 0) return null

  const items = pageItems(page, pageCount)
  const first = page <= 1
  const last = page >= pageCount

  return (
    <nav
      aria-label="Paginação da tabela"
      className="flex flex-col gap-3 rounded-xl bg-white px-3 py-2.5 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
        A mostrar <strong className="font-semibold text-slate-700 dark:text-slate-200">{from}</strong>–
        <strong className="font-semibold text-slate-700 dark:text-slate-200">{to}</strong> de{' '}
        <strong className="font-semibold text-slate-700 dark:text-slate-200">{total}</strong>{' '}
        {total === 1 ? 'registo' : 'registos'}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <span className="whitespace-nowrap">Por página</span>
          <Select
            aria-label="Registos por página"
            className="w-auto py-1.5 text-xs"
            value={String(pageSize)}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
          >
            {PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
        </label>

        <div className="flex items-center gap-0.5">
          <IconButton
            label="Primeira página"
            disabled={first}
            onClick={() => onPageChange(1)}
            className="disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronsLeft className="size-4" />
          </IconButton>
          <IconButton
            label="Página anterior"
            disabled={first}
            onClick={() => onPageChange(page - 1)}
            className="disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="size-4" />
          </IconButton>

          <ul className="mx-1 flex items-center gap-0.5">
            {items.map((it, i) =>
              it === 'gap' ? (
                <li key={`gap-${i}`} aria-hidden="true" className="px-1 text-xs text-slate-400">
                  …
                </li>
              ) : (
                <li key={it}>
                  <button
                    type="button"
                    aria-label={`Página ${it}`}
                    aria-current={it === page ? 'page' : undefined}
                    onClick={() => onPageChange(it)}
                    className={cn(
                      'inline-flex size-8 items-center justify-center rounded-lg text-xs font-semibold transition-colors',
                      it === page
                        ? 'bg-navy text-white dark:bg-brand dark:text-slate-900'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
                    )}
                  >
                    {it}
                  </button>
                </li>
              ),
            )}
          </ul>

          <IconButton
            label="Página seguinte"
            disabled={last}
            onClick={() => onPageChange(page + 1)}
            className="disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="size-4" />
          </IconButton>
          <IconButton
            label="Última página"
            disabled={last}
            onClick={() => onPageChange(pageCount)}
            className="disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronsRight className="size-4" />
          </IconButton>
        </div>
      </div>
    </nav>
  )
}
