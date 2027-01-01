import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

// Limpeza automática do DOM entre testes de componentes.
afterEach(() => {
  cleanup()
})
