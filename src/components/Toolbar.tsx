import { ArrowDownWideNarrow, FileSpreadsheet, FilterX, Mail, Plus, Search, Users } from 'lucide-react'
import { Button, Input, Select } from './ui'
import { RESULTADOS } from '../lib/validation'
import type { SortDirection, SortKey, VisitsFilter } from '../types'

/** Opções de ordenação da grelha (valor = `chave:direção`). */
const SORT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'dataVisita:desc', label: 'Data (mais recentes primeiro)' },
  { value: 'dataVisita:asc', label: 'Data (mais antigas primeiro)' },
  { value: 'nomeCliente:asc', label: 'Cliente (A–Z)' },
  { value: 'nomeCliente:desc', label: 'Cliente (Z–A)' },
  { value: 'resultado:asc', label: 'Resultado (A–Z)' },
  { value: 'resultado:desc', label: 'Resultado (Z–A)' },
  { value: 'updatedAt:desc', label: 'Atualizados mais recentemente' },
]

export function Toolbar({
  filter,
  onChange,
  onClear,
  total,
  filtered,
  sortKey,
  sortDir,
  onSortChange,
  onExport,
  onEmail,
  onAddNew,
  onAdmin,
}: {
  filter: VisitsFilter
  onChange: (patch: Partial<VisitsFilter>) => void
  onClear: () => void
  total: number
  filtered: number
  sortKey: SortKey
  sortDir: SortDirection
  onSortChange: (key: SortKey, dir: SortDirection) => void
  onExport: () => void
  onEmail: () => void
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
        <Button
          variant="secondary"
          onClick={onExport}
          disabled={filtered === 0}
          title="Descarrega um ficheiro Excel (.xlsx) com os registos filtrados (todas as páginas). O ficheiro contém os dados em texto simples — guarde-o em segurança."
        >
          <FileSpreadsheet className="size-4" />
          Exportar Excel
        </Button>
        <Button
          variant="secondary"
          onClick={onEmail}
          disabled={filtered === 0}
          title="Envia um ficheiro Excel (.xlsx) com os registos filtrados (todas as páginas) para o email da sua conta. O ficheiro segue em texto simples (fora do E2EE)."
        >
          <Mail className="size-4" />
          Enviar por email
        </Button>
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
            <Select
              value={filter.resultado}
              onChange={(e) => onChange({ resultado: e.target.value })}
              aria-label="Filtrar por resultado"
            >
              <option value="">Todos</option>
              {RESULTADOS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <ArrowDownWideNarrow className="size-4 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">Ordenar por</span>
            <Select
              aria-label="Ordenar por"
              className="w-auto min-w-[200px] py-1.5 text-xs"
              value={`${sortKey}:${sortDir}`}
              onChange={(e) => {
                const [key, dir] = e.target.value.split(':') as [SortKey, SortDirection]
                onSortChange(key, dir)
              }}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </label>

          {hasFilters ? (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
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
    </div>
  )
}
