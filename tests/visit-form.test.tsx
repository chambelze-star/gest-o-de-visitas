// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { VisitForm } from '../src/components/VisitForm'
import type { Visit } from '../src/types'

function existingVisit(resultado: string): Visit {
  return {
    id: 'v1',
    version: 1,
    keyVersion: 1,
    updatedBy: 'u1',
    updatedAt: '2027-01-01T10:00:00Z',
    data: {
      dataVisita: '2027-01-01',
      nomeCliente: 'Henrique Rocha',
      telefone: '912345678',
      morada: 'Rua da Esquina',
      resultado,
      observacoes: '',
    },
  }
}

describe('VisitForm', () => {
  it('mostra erros de validação e não submete com campos vazios', async () => {
    const onSubmit = vi.fn()
    const { container } = render(<VisitForm initial={null} onSubmit={onSubmit} />)

    fireEvent.submit(container.querySelector('form')!)

    expect(await screen.findByText('O nome do cliente é obrigatório.')).toBeInTheDocument()
    expect(screen.getByText('O telefone é obrigatório.')).toBeInTheDocument()
    expect(screen.getByText('O resultado é obrigatório.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('o campo Resultado é uma lista com apenas Sim e Não', () => {
    render(<VisitForm initial={null} onSubmit={() => {}} />)
    const select = screen.getByLabelText('Resultado')
    expect(select.tagName).toBe('SELECT')
    const options = Array.from((select as HTMLSelectElement).options).map((o) => o.value)
    expect(options).toEqual(['', 'Sim', 'Não'])
  })

  it('submete quando os campos obrigatórios estão preenchidos', async () => {
    const onSubmit = vi.fn()
    const { container } = render(<VisitForm initial={null} onSubmit={onSubmit} />)

    fireEvent.change(screen.getByLabelText('Nome do cliente'), { target: { value: 'João Silva' } })
    fireEvent.change(screen.getByLabelText('Telefone'), { target: { value: '912345678' } })
    fireEvent.change(screen.getByLabelText('Resultado'), { target: { value: 'Sim' } })
    fireEvent.submit(container.querySelector('form')!)

    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ nomeCliente: 'João Silva', telefone: '912345678', resultado: 'Sim' }),
    )
  })

  it('não aceita submeter sem escolher Sim ou Não', async () => {
    const onSubmit = vi.fn()
    const { container } = render(<VisitForm initial={null} onSubmit={onSubmit} />)

    fireEvent.change(screen.getByLabelText('Nome do cliente'), { target: { value: 'João Silva' } })
    fireEvent.change(screen.getByLabelText('Telefone'), { target: { value: '912345678' } })
    fireEvent.submit(container.querySelector('form')!)

    expect(await screen.findByText('O resultado é obrigatório.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('ao editar um registo antigo com texto livre mantém o valor visível', () => {
    const onSubmit = vi.fn()
    const { container } = render(<VisitForm initial={existingVisit('Comprou')} onSubmit={onSubmit} />)

    const select = screen.getByLabelText('Resultado') as HTMLSelectElement
    expect(select.value).toBe('Comprou')
    const labels = Array.from(select.options).map((o) => o.textContent)
    expect(labels).toEqual(['Selecione…', 'Sim', 'Não', 'Comprou (valor antigo)'])

    fireEvent.submit(container.querySelector('form')!)
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ resultado: 'Comprou' }))

    // Também pode ser corrigido para Sim/Não
    fireEvent.change(select, { target: { value: 'Não' } })
    fireEvent.submit(container.querySelector('form')!)
    expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ resultado: 'Não' }))
  })

  it('ao editar um registo com Sim/Não não mostra opção antiga', () => {
    render(<VisitForm initial={existingVisit('Não')} onSubmit={() => {}} />)
    const select = screen.getByLabelText('Resultado') as HTMLSelectElement
    expect(Array.from(select.options).map((o) => o.value)).toEqual(['', 'Sim', 'Não'])
    expect(select.value).toBe('Não')
  })
})
