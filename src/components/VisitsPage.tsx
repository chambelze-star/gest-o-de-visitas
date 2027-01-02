import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Toolbar } from './Toolbar'
import { VisitsTable } from './VisitsTable'
import { Pagination } from './Pagination'
import { DEFAULT_PAGE_SIZE, paginate } from '../lib/pagination'
import { VisitForm } from './VisitForm'
import { ConfirmDialog } from './ConfirmDialog'
import { AdminPanel } from './AdminPanel'
import { Button, Modal, Spinner } from './ui'
import { filterVisits, sortVisits } from '../lib/search'
import { downloadVisitsXlsx } from '../lib/xlsx'
import { emailVisitsXlsx } from '../lib/emailExport'
import type { SortDirection, SortKey, Visit, VisitPlain, VisitsFilter } from '../types'
import type { UseVisitsApi } from '../hooks/useVisits'
import type { useCryptoSession } from '../hooks/useCryptoSession'

const EMPTY_FILTER: VisitsFilter = {
  query: '',
  dataInicio: '',
  dataFim: '',
  nome: '',
  resultado: '',
}

export function VisitsPage({
  model,
  isAdmin,
  crypto,
  currentUserId,
  userEmail,
}: {
  model: UseVisitsApi
  isAdmin: boolean
  crypto: ReturnType<typeof useCryptoSession>
  currentUserId: string
  userEmail: string
}) {
  const [filter, setFilter] = useState<VisitsFilter>(EMPTY_FILTER)
  const [sortKey, setSortKey] = useState<SortKey>('dataVisita')
  const [sortDir, setSortDir] = useState<SortDirection>('desc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Visit | null>(null)
  const [deleting, setDeleting] = useState<Visit | null>(null)
  const [conflict, setConflict] = useState<{ id: string; plain: VisitPlain } | null>(null)
  const [adminOpen, setAdminOpen] = useState(false)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [emailOpen, setEmailOpen] = useState(false)
  const [emailBusy, setEmailBusy] = useState(false)
  const [emailMessage, setEmailMessage] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)

  async function handleEmail() {
    setEmailBusy(true)
    setEmailMessage(null)
    try {
      const res = await emailVisitsXlsx(sorted)
      setEmailOpen(false)
      const n = res.count === 1 ? '1 registo' : `${res.count} registos`
      setEmailMessage({
        tone: 'ok',
        text: `Ficheiro Excel com ${n} enviado para ${res.email || userEmail}. O email pode demorar alguns minutos a chegar; verifique também a pasta de spam.`,
      })
    } catch (e) {
      setEmailOpen(false)
      setEmailMessage({
        tone: 'err',
        text: e instanceof Error ? e.message : 'Não foi possível enviar o email.',
      })
    } finally {
      setEmailBusy(false)
    }
  }

  const filtered = useMemo(() => filterVisits(model.visits, filter), [model.visits, filter])
  const sorted = useMemo(
    () => sortVisits(filtered, sortKey, sortDir),
    [filtered, sortKey, sortDir],
  )
  const paginated = useMemo(() => paginate(sorted, page, pageSize), [sorted, page, pageSize])

  // Se a lista encolher (eliminação, filtro), manter a página dentro dos limites.
  useEffect(() => {
    if (paginated.page !== page) setPage(paginated.page)
  }, [paginated.page, page])

  function changeSort(key: SortKey, dir: SortDirection) {
    setSortKey(key)
    setSortDir(dir)
    setPage(1)
  }

  /** Clique no cabeçalho da coluna: alterna a direção se já for a coluna ativa. */
  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir(key === 'dataVisita' || key === 'updatedAt' ? 'desc' : 'asc')
    }
    setPage(1)
  }

  function openNew() {
    setEditing(null)
    setError(null)
    setFormOpen(true)
  }

  function openEdit(v: Visit) {
    setEditing(v)
    setError(null)
    setFormOpen(true)
  }

  async function handleSubmit(plain: VisitPlain) {
    setBusy(true)
    setError(null)
    try {
      if (editing) {
        const res = await model.edit(editing.id, plain, editing.version)
        if (res.conflict) {
          setConflict({ id: editing.id, plain })
          setBusy(false)
          return
        }
      } else {
        await model.add(plain)
      }
      setFormOpen(false)
      setEditing(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ocorreu um erro ao guardar.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    if (!deleting) return
    setBusy(true)
    setError(null)
    try {
      await model.remove(deleting.id)
      setDeleting(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ocorreu um erro ao eliminar.')
    } finally {
      setBusy(false)
    }
  }

  async function handleOverwrite() {
    if (!conflict) return
    setBusy(true)
    try {
      await model.overwrite(conflict.id, conflict.plain)
      setConflict(null)
      setFormOpen(false)
      setEditing(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ocorreu um erro ao guardar.')
    } finally {
      setBusy(false)
    }
  }

  function handleDiscardConflict() {
    setConflict(null)
    setFormOpen(false)
    setEditing(null)
    void model.refresh()
  }

  return (
    <div className="flex flex-col gap-4">
      <Toolbar
        filter={filter}
        onChange={(patch) => {
          setFilter((f) => ({ ...f, ...patch }))
          setPage(1)
        }}
        onClear={() => {
          setFilter(EMPTY_FILTER)
          setPage(1)
        }}
        total={model.visits.length}
        filtered={sorted.length}
        sortKey={sortKey}
        sortDir={sortDir}
        onSortChange={changeSort}
        onExport={() => downloadVisitsXlsx(sorted)}
        onEmail={() => {
          setEmailMessage(null)
          setEmailOpen(true)
        }}
        onAddNew={openNew}
        onAdmin={isAdmin ? () => setAdminOpen(true) : undefined}
      />

      {model.failures > 0 ? (
        <div className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>
            {model.failures} {model.failures === 1 ? 'registo não pôde' : 'registos não puderam'} ser
            decifrado(s). Pode indicar uma chave antiga ou integridade comprometida.
          </span>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
          {error}
        </div>
      ) : null}

      {emailMessage ? (
        <div
          role="status"
          className={
            emailMessage.tone === 'ok'
              ? 'flex items-start justify-between gap-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
              : 'flex items-start justify-between gap-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
          }
        >
          <span>{emailMessage.text}</span>
          <button
            type="button"
            onClick={() => setEmailMessage(null)}
            className="shrink-0 font-medium underline"
          >
            Fechar
          </button>
        </div>
      ) : null}

      {model.loading ? <Spinner label="A carregar registos…" /> : null}

      <VisitsTable
        visits={paginated.items}
        sortKey={sortKey}
        sortDir={sortDir}
        onSort={toggleSort}
        onEdit={openEdit}
        onDelete={setDeleting}
      />

      <Pagination
        page={paginated.page}
        pageCount={paginated.pageCount}
        pageSize={pageSize}
        total={paginated.total}
        from={paginated.from}
        to={paginated.to}
        onPageChange={setPage}
        onPageSizeChange={(n) => {
          setPageSize(n)
          setPage(1)
        }}
      />

      {/* Formulário (adicionar/editar) */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Editar visita' : 'Nova visita'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)} disabled={busy}>
              Cancelar
            </Button>
            <Button type="submit" form="visit-form" disabled={busy}>
              {busy ? 'A guardar…' : 'Guardar'}
            </Button>
          </>
        }
      >
        <VisitForm initial={editing} onSubmit={(plain) => void handleSubmit(plain)} />
      </Modal>

      {/* Confirmar envio por email */}
      <ConfirmDialog
        open={emailOpen}
        title="Enviar grelha por email"
        message={`Vai enviar um ficheiro Excel (.xlsx) com ${sorted.length} ${sorted.length === 1 ? 'registo' : 'registos'} (resultado dos filtros atuais, em todas as páginas) para o email da sua conta: ${userEmail}. Atenção: o ficheiro contém os dados em texto simples e o email não é cifrado ponta-a-ponta — quem tiver acesso à caixa de correio poderá ler os dados.`}
        confirmLabel="Enviar para o meu email"
        tone="primary"
        busy={emailBusy}
        onCancel={() => setEmailOpen(false)}
        onConfirm={() => void handleEmail()}
      />

      {/* Confirmar eliminação */}
      <ConfirmDialog
        open={deleting !== null}
        title="Eliminar visita"
        message={`Tem a certeza de que pretende eliminar o registo de "${deleting?.data.nomeCliente ?? ''}"? Esta ação não pode ser anulada.`}
        confirmLabel="Eliminar"
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void handleDelete()}
      />

      {/* Conflito de edição simultânea */}
      <Modal
        open={conflict !== null}
        onClose={() => setConflict(null)}
        title="Conflito de edição"
        footer={
          <>
            <Button variant="secondary" onClick={handleDiscardConflict} disabled={busy}>
              Manter a versão mais recente
            </Button>
            <Button variant="danger" onClick={() => void handleOverwrite()} disabled={busy}>
              Substituir com a minha edição
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Outro utilizador alterou este registo enquanto o editava. Escolha se pretende manter a
          versão mais recente ou substituir com a sua edição (a sua versão passa a ser a mais
          recente).
        </p>
      </Modal>

      {/* Administração */}
      {isAdmin ? (
        <AdminPanel
          open={adminOpen}
          onClose={() => setAdminOpen(false)}
          crypto={crypto}
          currentUserId={currentUserId}
        />
      ) : null}
    </div>
  )
}
