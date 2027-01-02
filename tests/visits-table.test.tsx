// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { VisitsTable } from '../src/components/VisitsTable'
import { Toolbar } from '../src/components/Toolbar'
import type { Visit, VisitsFilter } from '../src/types'

function visit(over: Partial<Visit> & { data?: Partial<Visit['data']> } = {}): Visit {
  const { data, ...rest } = over
  return {
    id: 'v1',
    version: 1,
    keyVersion: 1,
    updatedBy: 'u1',
    updatedAt: '2027-01-01T10:00:00Z',
    ...rest,
    data: {
      dataVisita: '2027-01-01',
      nomeCliente: 'Henrique Rocha',
      telefone: '931234567',
      morada: 'Rua da Esquina',
      resultado: 'Sim',
      observacoes: 'Cliente interessado',
      ...data,
    },
  }
}

const tableProps = {
  sortKey: 'dataVisita' as const,
  sortDir: 'desc' as const,
  onSort: () => {},
  onEdit: () => {},
  onDelete: () => {},
}

describe('VisitsTable (tabela de registos)', () => {
  it('apresenta uma tabela com cabeçalhos e uma linha por visita', () => {
    render(
      <VisitsTable
        {...tableProps}
        visits={[
          visit(),
          visit({
            id: 'v2',
            data: { nomeCliente: 'Ana Silva', resultado: 'Não', observacoes: '' },
          }),
        ]}
      />,
    )

    const table = screen.getByRole('table', { name: 'Registos de visitas' })
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((h) => h.textContent?.trim())
    expect(headers).toEqual(['Data', 'Cliente', 'Telefone', 'Morada', 'Resultado', 'Observações', 'Ações'])

    const rows = within(table).getAllByRole('row')
    // 1 linha de cabeçalho + 2 visitas
    expect(rows).toHaveLength(3)

    const row1 = rows[1]!
    expect(within(row1).getByText('01/01/2027')).toBeInTheDocument()
    expect(within(row1).getByText('Henrique Rocha')).toBeInTheDocument()
    expect(within(row1).getByText('931234567')).toBeInTheDocument()
    expect(within(row1).getByText('Rua da Esquina')).toBeInTheDocument()
    expect(within(row1).getByText('Sim')).toBeInTheDocument()
    expect(within(row1).getByText('Cliente interessado')).toBeInTheDocument()

    const row2 = rows[2]!
    expect(within(row2).getByText('Ana Silva')).toBeInTheDocument()
    expect(within(row2).getByText('Não')).toBeInTheDocument()
    // Observações vazias mostram "—"
    expect(within(row2).getByText('—')).toBeInTheDocument()
  })

  it('mostra o estado vazio', () => {
    render(<VisitsTable {...tableProps} visits={[]} />)
    expect(screen.getByText('Sem registos para mostrar.')).toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(2) // cabeçalho + linha vazia
  })

  it('acede às ações de editar e eliminar de cada linha', () => {
    const onEdit = vi.fn()
    const onDelete = vi.fn()
    const v = visit()
    render(<VisitsTable {...tableProps} visits={[v]} onEdit={onEdit} onDelete={onDelete} />)

    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }))
    expect(onEdit).toHaveBeenCalledWith(v)
    expect(onDelete).toHaveBeenCalledWith(v)
  })

  it('cabeçalhos ordenáveis chamam onSort e indicam a ordenação ativa', () => {
    const onSort = vi.fn()
    render(<VisitsTable {...tableProps} visits={[visit()]} onSort={onSort} />)

    const dataHeader = screen.getByRole('columnheader', { name: /Data/ })
    expect(dataHeader).toHaveAttribute('aria-sort', 'descending')
    fireEvent.click(within(dataHeader).getByRole('button'))
    expect(onSort).toHaveBeenCalledWith('dataVisita')

    fireEvent.click(screen.getByRole('button', { name: 'Cliente' }))
    expect(onSort).toHaveBeenCalledWith('nomeCliente')
    fireEvent.click(screen.getByRole('button', { name: 'Resultado' }))
    expect(onSort).toHaveBeenCalledWith('resultado')
    expect(screen.getByRole('columnheader', { name: /Cliente/ })).toHaveAttribute('aria-sort', 'none')
  })
})

describe('Toolbar — ordenação, exportação e email', () => {
  const filter: VisitsFilter = { query: '', dataInicio: '', dataFim: '', nome: '', resultado: '' }
  const baseProps = {
    filter,
    onChange: () => {},
    onClear: () => {},
    total: 2,
    filtered: 2,
    sortKey: 'dataVisita' as const,
    sortDir: 'desc' as const,
    onSortChange: () => {},
    onExport: () => {},
    onEmail: () => {},
    onAddNew: () => {},
  }

  it('envia a chave e a direção escolhidas', () => {
    const onSortChange = vi.fn()
    render(<Toolbar {...baseProps} onSortChange={onSortChange} />)

    const select = screen.getByLabelText('Ordenar por')
    expect(select).toHaveValue('dataVisita:desc')
    fireEvent.change(select, { target: { value: 'nomeCliente:asc' } })
    expect(onSortChange).toHaveBeenCalledWith('nomeCliente', 'asc')
  })

  it('filtro Resultado é uma lista com Todos, Sim e Não', () => {
    const onChange = vi.fn()
    render(<Toolbar {...baseProps} onChange={onChange} />)
    const select = screen.getByLabelText('Filtrar por resultado') as HTMLSelectElement
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual(['Todos', 'Sim', 'Não'])
    fireEvent.change(select, { target: { value: 'Não' } })
    expect(onChange).toHaveBeenCalledWith({ resultado: 'Não' })
  })

  it('botão “Exportar Excel” chama onExport e fica desativado sem registos', () => {
    const onExport = vi.fn()
    const { rerender } = render(<Toolbar {...baseProps} onExport={onExport} />)
    const button = screen.getByRole('button', { name: 'Exportar Excel' })
    expect(button).toBeEnabled()
    fireEvent.click(button)
    expect(onExport).toHaveBeenCalledTimes(1)

    rerender(<Toolbar {...baseProps} filtered={0} onExport={onExport} />)
    expect(screen.getByRole('button', { name: 'Exportar Excel' })).toBeDisabled()
  })

  it('botão “Enviar por email” chama onEmail e fica desativado sem registos', () => {
    const onEmail = vi.fn()
    const { rerender } = render(<Toolbar {...baseProps} onEmail={onEmail} />)
    const button = screen.getByRole('button', { name: 'Enviar por email' })
    expect(button).toBeEnabled()
    fireEvent.click(button)
    expect(onEmail).toHaveBeenCalledTimes(1)

    rerender(<Toolbar {...baseProps} filtered={0} onEmail={onEmail} />)
    expect(screen.getByRole('button', { name: 'Enviar por email' })).toBeDisabled()
  })
})
