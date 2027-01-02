/**
 * Validação de campos dos formulários.
 */

export interface FieldErrors {
  [field: string]: string | undefined
}

const PHONE_PATTERN = /^\+?[0-9][0-9 ]{6,18}$/

/**
 * Valida um número de telefone português. Aceita o formato nacional (9 dígitos)
 * ou internacional (+351…), com espaços opcionais. Não armazena nem envia nada.
 */
export function validatePhone(phone: string): string | undefined {
  const cleaned = phone.trim()
  if (!cleaned) return 'O telefone é obrigatório.'
  const digits = cleaned.replace(/\D/g, '')
  // Nacional (9) ou internacional PT (11, começa por 351) — tolerante até 15 dígitos.
  if (digits.length < 9 || digits.length > 15) return 'O telefone deve ter entre 9 e 15 dígitos.'
  if (!PHONE_PATTERN.test(cleaned)) return 'O telefone contém carateres inválidos.'
  return undefined
}

export function validateRequired(value: string, label: string): string | undefined {
  if (!value.trim()) return `${label} é obrigatório.`
  return undefined
}

export function validateDate(value: string): string | undefined {
  if (!value) return 'A data da visita é obrigatória.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return 'Formato de data inválido.'
  const d = new Date(`${value}T00:00:00`)
  if (Number.isNaN(d.getTime())) return 'Data inválida.'
  return undefined
}

/** Escolhas únicas do campo Resultado (apenas Sim ou Não). */
export const RESULTADOS = ['Sim', 'Não'] as const
export type Resultado = (typeof RESULTADOS)[number]

export function isResultadoValido(value: string): value is Resultado {
  return (RESULTADOS as readonly string[]).includes(value)
}

export function validateResultado(value: string): string | undefined {
  if (!value.trim()) return 'O resultado é obrigatório.'
  return undefined
}

export const MIN_PASSWORD_LENGTH = 8

/** Valida a nova palavra-passe (usada ao recuperar ou alterar a palavra-passe). */
export function validatePassword(password: string): string | undefined {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `A palavra-passe deve ter pelo menos ${MIN_PASSWORD_LENGTH} carateres.`
  }
  return undefined
}

export function validatePasswordConfirmation(password: string, confirmation: string): string | undefined {
  if (password !== confirmation) return 'As palavras-passe não coincidem.'
  return undefined
}

/** Data de hoje no formato `yyyy-mm-dd` (fuso horário local). */
export function todayIso(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
