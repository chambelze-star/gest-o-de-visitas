import { FilterX, Plus, Search, Users } from 'lucide-react'
import { Button, Input } from './ui'
import type { VisitsFilter } from '../types'

export function Toolbar({
  filter,
  onChange,
  onClear,
  total,
  filtered,
  onAddNew,
  onAdmin,
}: {
  filter: VisitsFilter
  onChange: (patch: Partial<VisitsFilter>) => void
  onClear: () => void
  total: number
  filtered: number
  onAddNew: () => void
  onAdmin?: () => void
}) {
  const hasFilters = Boolean(
    filter.query || filter.dataInicio || filter.dataFim || filter.nome || filter.resultado,
  )

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-lg font-bold text-slate-900 dark:text-slate-100">
          Visitas a clientes
          <span className="ml-2 align-middle text-sm font-medium text-slate-500 dark:text-slate-400">
            {total} {total === 1 ? 'registo' : 'registos'}
          </span>
        </h1>
        {onAdmin ? (
          <Button variant="secondary" onClick={onAdmin}>
            <Users className="size-4" />
            Administração
          </Button>
        ) : null}
        <Button onClick={onAddNew}>
          <Plus className="size-4" />
          Adicionar visita
        </Button>
      </div>

      <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            value={filter.query}
            onChange={(e) => onChange({ query: e.target.value })}
            placeholder="Pesquisar (cliente, morada, telefone, resultado, observações)…"
            className="pl-9"
            aria-label="Pesquisar"
          />
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            Data (início)
            <Input
              type="date"
              value={filter.dataInicio}
              onChange={(e) => onChange({ dataInicio: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            Data (fim)
            <Input
              type="date"
              value={filter.dataFim}
              onChange={(e) => onChange({ dataFim: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            Nome do cliente
            <Input value={filter.nome} onChange={(e) => onChange({ nome: e.target.value })} placeholder="Filtrar por nome" />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            Resultado
            <Input
              value={filter.resultado}
              onChange={(e) => onChange({ resultado: e.target.value })}
              placeholder="Filtrar por resultado"
            />
          </label>
        </div>

        {hasFilters ? (
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              {filtered} {filtered === 1 ? 'resultado' : 'resultados'}
            </span>
            <button
              type="button"
              onClick={onClear}
              className="inline-flex items-center gap-1 font-medium text-navy hover:underline dark:text-brand"
            >
              <FilterX className="size-3.5" />
              Limpar filtros
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
