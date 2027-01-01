// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { VisitsGrid } from '../src/components/VisitsGrid'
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
      resultado: 'Comprou',
      observacoes: 'Cliente interessado',
      ...data,
    },
  }
}

describe('VisitsGrid (grelha de registos)', () => {
  it('apresenta cada visita num cartão com todos os campos', () => {
    render(
      <VisitsGrid
        visits={[visit(), visit({ id: 'v2', data: { nomeCliente: 'Ana Silva', resultado: 'Voltar a contactar', observacoes: '' } })]}
        onEdit={() => {}}
        onDelete={() => {}}
      />,
    )

    const grid = screen.getByRole('list', { name: 'Registos de visitas' })
    expect(grid).toHaveClass('grid')
    const cards = screen.getAllByRole('article')
    expect(cards).toHaveLength(2)

    const first = cards[0]!
    expect(within(first).getByText('Henrique Rocha')).toBeInTheDocument()
    expect(within(first).getByText('01/01/2027')).toBeInTheDocument()
    expect(within(first).getByText('931234567')).toBeInTheDocument()
    expect(within(first).getByText('Rua da Esquina')).toBeInTheDocument()
    expect(within(first).getByText('Comprou')).toBeInTheDocument()
    expect(within(first).getByText('Cliente interessado')).toBeInTheDocument()

    const second = cards[1]!
    expect(within(second).getByText('Ana Silva')).toBeInTheDocument()
    expect(within(second).queryByText('Observações')).not.toBeInTheDocument()
  })

  it('mostra o estado vazio', () => {
    render(<VisitsGrid visits={[]} onEdit={() => {}} onDelete={() => {}} />)
    expect(screen.getByText('Sem registos para mostrar.')).toBeInTheDocument()
  })

  it('acede às ações de editar e eliminar de cada cartão', () => {
    const onEdit = vi.fn()
    const onDelete = vi.fn()
    const v = visit()
    render(<VisitsGrid visits={[v]} onEdit={onEdit} onDelete={onDelete} />)

    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }))
    expect(onEdit).toHaveBeenCalledWith(v)
    expect(onDelete).toHaveBeenCalledWith(v)
  })
})

describe('Toolbar — ordenação e exportação', () => {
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
