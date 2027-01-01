import { describe, expect, it } from 'vitest'
import {
  todayIso,
  validateDate,
  validatePassword,
  validatePasswordConfirmation,
  validatePhone,
  validateRequired,
} from '../src/lib/validation'

describe('validatePhone', () => {
  it('aceita números portugueses válidos', () => {
    expect(validatePhone('912 345 678')).toBeUndefined()
    expect(validatePhone('912345678')).toBeUndefined()
    expect(validatePhone('+351 912 345 678')).toBeUndefined()
    expect(validatePhone('+351912345678')).toBeUndefined()
  })

  it('rejeita números inválidos', () => {
    expect(validatePhone('')).toBe('O telefone é obrigatório.')
    expect(validatePhone('123')).toBeDefined()
    expect(validatePhone('abc')).toBeDefined()
    expect(validatePhone('9123 4567 8901 2345 6')).toBeDefined()
  })
})

describe('validateRequired', () => {
  it('exige valor', () => {
    expect(validateRequired('', 'Nome')).toBe('Nome é obrigatório.')
    expect(validateRequired('  ', 'Nome')).toBe('Nome é obrigatório.')
    expect(validateRequired('João', 'Nome')).toBeUndefined()
  })
})

describe('validateDate / todayIso', () => {
  it('valida datas em formato ISO', () => {
    expect(validateDate('2026-01-01')).toBeUndefined()
    expect(validateDate('01/01/2026')).toBeDefined()
    expect(validateDate('')).toBeDefined()
  })

  it('devolve a data de hoje no formato correto', () => {
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe('validatePassword / validatePasswordConfirmation', () => {
  it('exige pelo menos 8 carateres', () => {
    expect(validatePassword('')).toBe('A palavra-passe deve ter pelo menos 8 carateres.')
    expect(validatePassword('1234567')).toBe('A palavra-passe deve ter pelo menos 8 carateres.')
    expect(validatePassword('12345678')).toBeUndefined()
    expect(validatePassword('uma-palavra-passe-longa')).toBeUndefined()
  })

  it('exige que a confirmação coincida', () => {
    expect(validatePasswordConfirmation('12345678', '12345678')).toBeUndefined()
    expect(validatePasswordConfirmation('12345678', '87654321')).toBe(
      'As palavras-passe não coincidem.',
    )
  })
})
