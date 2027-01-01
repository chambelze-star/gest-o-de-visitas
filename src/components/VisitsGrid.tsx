import { CalendarDays, MapPin, Pencil, Phone, Trash2 } from 'lucide-react'
import { formatDate } from '../lib/search'
import type { Visit } from '../types'
import { IconButton } from './ui'

/**
 * Apresentação dos registos em grelha de cartões responsiva:
 * 1 coluna no telemóvel, 2 em tablets e 3 em ecrãs largos.
 */
export function VisitsGrid({
  visits,
  onEdit,
  onDelete,
}: {
  visits: Visit[]
  onEdit: (visit: Visit) => void
  onDelete: (visit: Visit) => void
}) {
  if (visits.length === 0) {
    return (
      <p className="rounded-xl bg-white px-4 py-10 text-center text-slate-500 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-800">
        Sem registos para mostrar.
      </p>
    )
  }

  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Registos de visitas">
      {visits.map((v) => (
        <li key={v.id} className="min-w-0">
          <VisitCard visit={v} onEdit={onEdit} onDelete={onDelete} />
        </li>
      ))}
    </ul>
  )
}

function VisitCard({
  visit: v,
  onEdit,
  onDelete,
}: {
  visit: Visit
  onEdit: (visit: Visit) => void
  onDelete: (visit: Visit) => void
}) {
  return (
    <article className="flex h-full flex-col rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 transition-shadow hover:shadow-md dark:bg-slate-900 dark:ring-slate-800">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p
            className="break-words text-base font-semibold text-slate-900 dark:text-slate-100"
            title={v.data.nomeCliente}
          >
            {v.data.nomeCliente}
          </p>
          <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{formatDate(v.data.dataVisita)}</span>
          </p>
        </div>
        <div className="-mr-2 -mt-1 flex shrink-0">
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

      <dl className="mt-3 flex flex-col gap-1.5 text-sm">
        <div className="flex items-start gap-2">
          <dt className="sr-only">Telefone</dt>
          <Phone className="mt-0.5 size-4 shrink-0 text-slate-400 dark:text-slate-500" aria-hidden="true" />
          <dd className="min-w-0 break-words text-slate-700 dark:text-slate-300">
            {v.data.telefone || '—'}
          </dd>
        </div>
        <div className="flex items-start gap-2">
          <dt className="sr-only">Morada</dt>
          <MapPin className="mt-0.5 size-4 shrink-0 text-slate-400 dark:text-slate-500" aria-hidden="true" />
          <dd className="min-w-0 break-words text-slate-700 dark:text-slate-300">
            {v.data.morada || '—'}
          </dd>
        </div>
      </dl>

      <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
          Resultado
        </p>
        <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-slate-700 dark:text-slate-200">
          {v.data.resultado || '—'}
        </p>
      </div>

      {v.data.observacoes ? (
        <div className="mt-2">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
            Observações
          </p>
          <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-slate-500 dark:text-slate-400">
            {v.data.observacoes}
          </p>
        </div>
      ) : null}
    </article>
  )
}
