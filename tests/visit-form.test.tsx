// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { VisitForm } from '../src/components/VisitForm'

describe('VisitForm', () => {
  it('mostra erros de validação e não submete com campos vazios', async () => {
    const onSubmit = vi.fn()
    const { container } = render(<VisitForm initial={null} onSubmit={onSubmit} />)

    fireEvent.submit(container.querySelector('form')!)

    expect(await screen.findByText('O nome do cliente é obrigatório.')).toBeInTheDocument()
    expect(screen.getByText('O telefone é obrigatório.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submete quando os campos obrigatórios estão preenchidos', async () => {
    const onSubmit = vi.fn()
    const { container } = render(<VisitForm initial={null} onSubmit={onSubmit} />)

    fireEvent.change(screen.getByLabelText('Nome do cliente'), { target: { value: 'João Silva' } })
    fireEvent.change(screen.getByLabelText('Telefone'), { target: { value: '912345678' } })
    fireEvent.submit(container.querySelector('form')!)

    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ nomeCliente: 'João Silva', telefone: '912345678' }),
    )
  })
})
