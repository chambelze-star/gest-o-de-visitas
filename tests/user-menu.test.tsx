// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { TopBar } from '../src/components/TopBar'

function renderTopBar(overrides: Partial<Parameters<typeof TopBar>[0]> = {}) {
  const props = {
    email: 'utilizador@exemplo.pt',
    isAdmin: false,
    logout: vi.fn(),
    onChangePassword: vi.fn(),
    theme: 'light' as const,
    toggleTheme: vi.fn(),
    online: true,
    syncState: 'online' as const,
    canInstall: false,
    promptInstall: vi.fn(),
    ...overrides,
  }
  render(<TopBar {...props} />)
  return props
}

describe('TopBar — menu do utilizador', () => {
  it('abre o menu e mostra as opções de conta', () => {
    renderTopBar({ email: 'prazereschambel@hotmail.com' })
    expect(screen.queryByRole('menu', { name: 'Menu do utilizador' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Menu do utilizador' }))

    const menu = screen.getByRole('menu', { name: 'Menu do utilizador' })
    expect(menu).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Alterar palavra-passe' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Terminar sessão' })).toBeInTheDocument()
    expect(screen.getAllByText('prazereschambel@hotmail.com').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Membro').length).toBeGreaterThan(0)
  })

  it('“Alterar palavra-passe” chama o callback e fecha o menu', () => {
    const props = renderTopBar()
    fireEvent.click(screen.getByRole('button', { name: 'Menu do utilizador' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Alterar palavra-passe' }))

    expect(props.onChangePassword).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu', { name: 'Menu do utilizador' })).not.toBeInTheDocument()
  })

  it('“Terminar sessão” chama o logout e fecha o menu', () => {
    const props = renderTopBar()
    fireEvent.click(screen.getByRole('button', { name: 'Menu do utilizador' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Terminar sessão' }))

    expect(props.logout).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu', { name: 'Menu do utilizador' })).not.toBeInTheDocument()
  })

  it('fecha com Escape e com clique fora', () => {
    renderTopBar()
    fireEvent.click(screen.getByRole('button', { name: 'Menu do utilizador' }))
    expect(screen.getByRole('menu', { name: 'Menu do utilizador' })).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('menu', { name: 'Menu do utilizador' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Menu do utilizador' }))
    fireEvent.mouseDown(document.body)
    expect(screen.queryByRole('menu', { name: 'Menu do utilizador' })).not.toBeInTheDocument()
  })
})
