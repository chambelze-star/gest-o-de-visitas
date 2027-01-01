import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'

/**
 * Content-Security-Policy injetada apenas na build de produção.
 *
 * Como o GitHub Pages não permite definir cabeçalhos HTTP, a CSP é entregue
 * através de uma <meta>. É aplicada apenas em produção para não interferir
 * com o HMR do servidor de desenvolvimento (que injecta scripts inline).
 *
 * O Supabase é contactado pelo nome público do projeto, por isso usa-se o
 * curinga `*.supabase.co` para cobrir `https://…` (REST/Auth) e `wss://…`
 * (Realtime/WebSockets).
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
].join('; ')

function injectCsp(): Plugin {
  return {
    name: 'inject-csp',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
          injectTo: 'head-prepend' as const,
        },
      ]
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Base relativa para funcionar corretamente em GitHub Pages
  // (projetos servidos em `username.github.io/repositorio/`).
  base: './',
  plugins: [react(), tailwindcss(), injectCsp()],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
})
