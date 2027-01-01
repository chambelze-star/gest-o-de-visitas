import { ArrowDown, ArrowUp, ChevronsUpDown, Pencil, Trash2 } from 'lucide-react'
import { formatDate } from '../lib/search'
import type { SortDirection, SortKey, Visit } from '../types'
import { IconButton, cn } from './ui'

const COLUMN_COUNT = 7

/**
 * Tabela de registos: uma linha por visita e uma coluna por campo
 * (Data, Cliente, Telefone, Morada, Resultado, Observações, Ações).
 * Em ecrãs estreitos a tabela mantém-se e ganha deslocamento horizontal.
 */
export function VisitsTable({
  visits,
  sortKey,
  sortDir,
  onSort,
  onEdit,
  onDelete,
}: {
  visits: Visit[]
  sortKey: SortKey
  sortDir: SortDirection
  onSort: (key: SortKey) => void
  onEdit: (visit: Visit) => void
  onDelete: (visit: Visit) => void
}) {
  return (
    <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-sm">
          <caption className="sr-only">Registos de visitas</caption>
          <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50">
            <tr>
              <SortableTh label="Data" column="dataVisita" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <SortableTh label="Cliente" column="nomeCliente" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <Th>Telefone</Th>
              <Th>Morada</Th>
              <SortableTh label="Resultado" column="resultado" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <Th>Observações</Th>
              <Th className="text-right">Ações</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visits.map((v) => (
              <tr key={v.id} className="align-top hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                  {formatDate(v.data.dataVisita)}
                </td>
                <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                  <span className="block max-w-[180px] break-words">{v.data.nomeCliente}</span>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-300">
                  {v.data.telefone || '—'}
                </td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                  <span className="block max-w-[200px] break-words">{v.data.morada || '—'}</span>
                </td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                  <span className="block max-w-[170px] break-words">{v.data.resultado || '—'}</span>
                </td>
                <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                  <span className="block max-w-[240px] whitespace-pre-wrap break-words">
                    {v.data.observacoes || '—'}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <IconButton label="Editar" onClick={() => onEdit(v)}>
                    <Pencil className="size-4" />
                  </IconButton>
                  <IconButton
                    label="Eliminar"
                    onClick={() => onDelete(v)}
                    className="text-rose-600 hover:text-rose-700 dark:text-rose-400"
                  >
                    <Trash2 className="size-4" />
                  </IconButton>
                </td>
              </tr>
            ))}
            {visits.length === 0 ? (
              <tr>
                <td colSpan={COLUMN_COUNT} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                  Sem registos para mostrar.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Th({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <th
      scope="col"
      className={cn('whitespace-nowrap px-4 py-3 font-medium text-slate-500 dark:text-slate-400', className)}
    >
      {children}
    </th>
  )
}

function SortableTh({
  label,
  column,
  sortKey,
  sortDir,
  onSort,
}: {
  label: string
  column: SortKey
  sortKey: SortKey
  sortDir: SortDirection
  onSort: (key: SortKey) => void
}) {
  const active = column === sortKey
  return (
    <th
      scope="col"
      aria-sort={active ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
      className="whitespace-nowrap px-4 py-3"
    >
      <button
        type="button"
        onClick={() => onSort(column)}
        title={`Ordenar por ${label.toLowerCase()}`}
        className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
      >
        {label}
        {active ? (
          sortDir === 'asc' ? (
            <ArrowUp className="size-3.5" aria-hidden="true" />
          ) : (
            <ArrowDown className="size-3.5" aria-hidden="true" />
          )
        ) : (
          <ChevronsUpDown className="size-3.5 opacity-50" aria-hidden="true" />
        )}
      </button>
    </th>
  )
}
