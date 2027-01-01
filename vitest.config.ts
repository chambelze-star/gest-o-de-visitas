import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  test: {
    // O default é o ambiente "node" (necessário ao Web Crypto nativo).
    // Os testes de componentes definem `// @vitest-environment jsdom`.
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/setup.ts'],
    globals: false,
    // Sempre que possível, limita o output a falhas reais.
    passWithNoTests: true,
  },
})
