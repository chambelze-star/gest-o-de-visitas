import { ArrowDown, ArrowUp, ChevronsUpDown, MapPin, Pencil, Phone, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatDate } from '../lib/search'
import type { SortDirection, SortKey, Visit } from '../types'
import { IconButton } from './ui'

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
    <>
      {/* Desktop (tabela) */}
      <div className="hidden overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200 md:block dark:bg-slate-900 dark:ring-slate-800">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50">
            <tr>
              <Th label="Data" column="dataVisita" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <Th label="Cliente" column="nomeCliente" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <th className="px-4 py-3 font-medium text-slate-500 dark:text-slate-400">Telefone</th>
              <th className="px-4 py-3 font-medium text-slate-500 dark:text-slate-400">Morada</th>
              <th className="px-4 py-3 font-medium text-slate-500 dark:text-slate-400">Resultado</th>
              <th className="hidden px-4 py-3 font-medium text-slate-500 lg:table-cell dark:text-slate-400">
                Observações
              </th>
              <th className="px-4 py-3 text-right font-medium text-slate-500 dark:text-slate-400">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visits.map((v) => (
              <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                  {formatDate(v.data.dataVisita)}
                </td>
                <td className="px-4 py-3 text-slate-900 dark:text-slate-100">{v.data.nomeCliente}</td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-300">
                  {v.data.telefone}
                </td>
                <td className="max-w-[220px] truncate px-4 py-3 text-slate-600 dark:text-slate-300">
                  {v.data.morada || '—'}
                </td>
                <td className="max-w-[180px] truncate px-4 py-3 text-slate-600 dark:text-slate-300">
                  {v.data.resultado || '—'}
                </td>
                <td className="hidden max-w-[240px] truncate px-4 py-3 text-slate-500 lg:table-cell dark:text-slate-400">
                  {v.data.observacoes || '—'}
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
                <td colSpan={7} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                  Sem registos para mostrar.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {/* Mobile (cartões) */}
      <div className="flex flex-col gap-3 md:hidden">
        {visits.length === 0 ? (
          <p className="rounded-xl bg-white px-4 py-10 text-center text-slate-500 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-800">
            Sem registos para mostrar.
          </p>
        ) : (
          visits.map((v) => (
            <Card key={v.id} visit={v} onEdit={onEdit} onDelete={onDelete} />
          ))
        )}
      </div>
    </>
  )
}

function Th({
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
    <th className="px-4 py-3">
      <button
        type="button"
        onClick={() => onSort(column)}
        className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
      >
        {label}
        {active ? (
          sortDir === 'asc' ? (
            <ArrowUp className="size-3.5" />
          ) : (
            <ArrowDown className="size-3.5" />
          )
        ) : (
          <ChevronsUpDown className="size-3.5 opacity-50" />
        )}
      </button>
    </th>
  )
}

function Card({
  visit: v,
  onEdit,
  onDelete,
}: {
  visit: Visit
  onEdit: (visit: Visit) => void
  onDelete: (visit: Visit) => void
}) {
  return (
    <article className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {v.data.nomeCliente}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{formatDate(v.data.dataVisita)}</p>
        </div>
        <div className="flex shrink-0">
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
        </div>
      </div>

      <dl className="mt-3 space-y-1.5 text-sm">
        {v.data.telefone ? (
          <Row icon={<Phone className="size-4" />} value={v.data.telefone} />
        ) : null}
        {v.data.morada ? <Row icon={<MapPin className="size-4" />} value={v.data.morada} /> : null}
      </dl>

      {v.data.resultado ? (
        <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
          {v.data.resultado}
        </p>
      ) : null}
      {v.data.observacoes ? (
        <p className="mt-2 whitespace-pre-wrap text-sm text-slate-500 dark:text-slate-400">
          {v.data.observacoes}
        </p>
      ) : null}
    </article>
  )
}

function Row({ icon, value }: { icon: ReactNode; value: string }) {
  return (
    <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
      <span className="text-slate-400 dark:text-slate-500">{icon}</span>
      <span>{value}</span>
    </div>
  )
}
