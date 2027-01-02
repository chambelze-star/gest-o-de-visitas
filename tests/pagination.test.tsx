// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Pagination } from '../src/components/Pagination'
import { DEFAULT_PAGE_SIZE, pageItems, paginate } from '../src/lib/pagination'

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1)

describe('paginate', () => {
  it('divide os itens em páginas e calcula os limites', () => {
    const items = range(23)
    const p1 = paginate(items, 1, 10)
    expect(p1.items).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(p1).toMatchObject({ page: 1, pageCount: 3, total: 23, from: 1, to: 10 })

    const p3 = paginate(items, 3, 10)
    expect(p3.items).toEqual([21, 22, 23])
    expect(p3).toMatchObject({ page: 3, pageCount: 3, total: 23, from: 21, to: 23 })
  })

  it('limita a página pedida ao intervalo válido', () => {
    const items = range(5)
    expect(paginate(items, 0, 10)).toMatchObject({ page: 1, pageCount: 1, from: 1, to: 5 })
    expect(paginate(items, 99, 10)).toMatchObject({ page: 1, pageCount: 1, from: 1, to: 5 })
    expect(paginate(range(25), 99, 10)).toMatchObject({ page: 3, from: 21, to: 25 })
  })

  it('trata listas vazias', () => {
    const p = paginate([], 1, 10)
    expect(p).toMatchObject({ items: [], page: 1, pageCount: 1, total: 0, from: 0, to: 0 })
  })

  it('usa 10 itens por página por omissão', () => {
    expect(DEFAULT_PAGE_SIZE).toBe(10)
    expect(paginate(range(25), 1, 25).pageCount).toBe(1)
    expect(paginate(range(51), 2, 50).items).toHaveLength(1)
  })
})

describe('pageItems', () => {
  it('mostra todas as páginas quando são poucas', () => {
    expect(pageItems(1, 1)).toEqual([1])
    expect(pageItems(3, 5)).toEqual([1, 2, 3, 4, 5])
    expect(pageItems(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('usa elipses no início, no meio e no fim', () => {
    expect(pageItems(1, 10)).toEqual([1, 2, 3, 4, 5, 'gap', 10])
    expect(pageItems(2, 10)).toEqual([1, 2, 3, 4, 5, 'gap', 10])
    expect(pageItems(5, 10)).toEqual([1, 'gap', 4, 5, 6, 'gap', 10])
    expect(pageItems(9, 10)).toEqual([1, 'gap', 6, 7, 8, 9, 10])
    expect(pageItems(10, 10)).toEqual([1, 'gap', 6, 7, 8, 9, 10])
  })
})

describe('Pagination (barra de paginação)', () => {
  const base = {
    page: 1,
    pageCount: 3,
    pageSize: 10,
    total: 23,
    from: 1,
    to: 10,
    onPageChange: () => {},
    onPageSizeChange: () => {},
  }

  it('mostra o intervalo e desativa os botões no início', () => {
    render(<Pagination {...base} />)
    const nav = screen.getByRole('navigation', { name: 'Paginação da tabela' })
    expect(nav.textContent?.replace(/\s+/g, ' ')).toContain('A mostrar 1–10 de 23 registos')
    expect(screen.getByRole('button', { name: 'Primeira página' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Página seguinte' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Última página' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Página 1' })).toHaveAttribute('aria-current', 'page')
  })

  it('navega entre páginas e desativa os botões no fim', () => {
    const onPageChange = vi.fn()
    render(<Pagination {...base} page={3} from={21} to={23} onPageChange={onPageChange} />)

    expect(screen.getByRole('button', { name: 'Primeira página' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Página seguinte' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Última página' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Página 3' })).toHaveAttribute('aria-current', 'page')

    fireEvent.click(screen.getByRole('button', { name: 'Página anterior' }))
    expect(onPageChange).toHaveBeenLastCalledWith(2)
    fireEvent.click(screen.getByRole('button', { name: 'Primeira página' }))
    expect(onPageChange).toHaveBeenLastCalledWith(1)
    fireEvent.click(screen.getByRole('button', { name: 'Página 2' }))
    expect(onPageChange).toHaveBeenLastCalledWith(2)
  })

  it('botão “Página seguinte” avança uma página', () => {
    const onPageChange = vi.fn()
    render(<Pagination {...base} page={2} from={11} to={20} onPageChange={onPageChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Página seguinte' }))
    expect(onPageChange).toHaveBeenLastCalledWith(3)
    fireEvent.click(screen.getByRole('button', { name: 'Última página' }))
    expect(onPageChange).toHaveBeenLastCalledWith(3)
  })

  it('permite alterar os registos por página', () => {
    const onPageSizeChange = vi.fn()
    render(<Pagination {...base} onPageSizeChange={onPageSizeChange} />)
    const select = screen.getByLabelText('Registos por página')
    expect(select).toHaveValue('10')
    fireEvent.change(select, { target: { value: '25' } })
    expect(onPageSizeChange).toHaveBeenCalledWith(25)
  })

  it('não aparece quando não há registos', () => {
    render(<Pagination {...base} pageCount={1} total={0} from={0} to={0} />)
    expect(screen.queryByRole('navigation', { name: 'Paginação da tabela' })).not.toBeInTheDocument()
  })
})
