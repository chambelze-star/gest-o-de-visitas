// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { SetPasswordScreen } from '../src/components/SetPasswordScreen'
import { ChangePasswordModal } from '../src/components/ChangePasswordModal'
import type { useAuth } from '../src/hooks/useAuth'

function fakeAuth(changePassword: (pw: string) => Promise<string | null>) {
  return {
    user: { email: 'utilizador@exemplo.pt' },
    changePassword,
    logout: vi.fn(),
  } as unknown as ReturnType<typeof useAuth>
}

describe('SetPasswordScreen (ligação de recuperação)', () => {
  it('valida e não submete palavras-passe curtas ou diferentes', async () => {
    const changePassword = vi.fn().mockResolvedValue(null)
    render(
      <SetPasswordScreen auth={fakeAuth(changePassword)} theme="light" toggleTheme={() => {}} />,
    )

    fireEvent.change(screen.getByLabelText('Nova palavra-passe'), { target: { value: 'curta' } })
    fireEvent.change(screen.getByLabelText('Confirmar palavra-passe'), { target: { value: 'outra' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar palavra-passe' }))

    expect(await screen.findByText('A palavra-passe deve ter pelo menos 8 carateres.')).toBeInTheDocument()
    expect(screen.getByText('As palavras-passe não coincidem.')).toBeInTheDocument()
    expect(changePassword).not.toHaveBeenCalled()
  })

  it('submete a nova palavra-passe quando os campos são válidos', async () => {
    const changePassword = vi.fn().mockResolvedValue(null)
    render(
      <SetPasswordScreen auth={fakeAuth(changePassword)} theme="light" toggleTheme={() => {}} />,
    )

    fireEvent.change(screen.getByLabelText('Nova palavra-passe'), {
      target: { value: 'nova-palavra-passe' },
    })
    fireEvent.change(screen.getByLabelText('Confirmar palavra-passe'), {
      target: { value: 'nova-palavra-passe' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar palavra-passe' }))

    await vi.waitFor(() => expect(changePassword).toHaveBeenCalledWith('nova-palavra-passe'))
  })

  it('mostra o erro devolvido pelo Supabase', async () => {
    const changePassword = vi.fn().mockResolvedValue('A palavra-passe é demasiado fraca.')
    render(
      <SetPasswordScreen auth={fakeAuth(changePassword)} theme="light" toggleTheme={() => {}} />,
    )

    fireEvent.change(screen.getByLabelText('Nova palavra-passe'), {
      target: { value: '12345678' },
    })
    fireEvent.change(screen.getByLabelText('Confirmar palavra-passe'), {
      target: { value: '12345678' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar palavra-passe' }))

    expect(await screen.findByText('A palavra-passe é demasiado fraca.')).toBeInTheDocument()
  })
})

describe('ChangePasswordModal (utilizador autenticado)', () => {
  it('não aparece quando fechado', () => {
    render(
      <ChangePasswordModal
        open={false}
        onClose={() => {}}
        auth={fakeAuth(vi.fn().mockResolvedValue(null))}
      />,
    )
    expect(screen.queryByRole('dialog', { name: 'Alterar palavra-passe' })).not.toBeInTheDocument()
  })

  it('altera a palavra-passe e confirma o sucesso', async () => {
    const changePassword = vi.fn().mockResolvedValue(null)
    render(
      <ChangePasswordModal open onClose={() => {}} auth={fakeAuth(changePassword)} />,
    )

    fireEvent.change(screen.getByLabelText('Nova palavra-passe'), {
      target: { value: 'outra-palavra-passe' },
    })
    fireEvent.change(screen.getByLabelText('Confirmar palavra-passe'), {
      target: { value: 'outra-palavra-passe' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    await vi.waitFor(() => expect(changePassword).toHaveBeenCalledWith('outra-palavra-passe'))
    expect(await screen.findByText('Palavra-passe alterada com sucesso.')).toBeInTheDocument()
  })
})
