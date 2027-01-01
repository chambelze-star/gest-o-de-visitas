/* Gestão de Visitas a Clientes — Service Worker
 *
 * Política de cache rigorosa:
 *  - Apenas são colocadas em cache respostas do MESMO domínio (recursos
 *    estáticos da aplicação: HTML, JS, CSS, ícones).
 *  - Pedidos cross-origin (Supabase REST/Auth, Realtime/WebSockets) passam
 *    SEMPRE diretamente para a rede e nunca são guardados em cache.
 *  - Os dados das visitas só existem em memória (decifrados) no dispositivo
 *    do utilizador autorizado; NUNCA são escritos em cache, IndexedDB de
 *    dados, localStorage ou no Service Worker.
 */

const CACHE_PREFIX = 'gestao-visitas-'
// Incremente VERSION em cada deploy que altere a app para forçar nova cache.
const VERSION = 'v1'
const CACHE_NAME = CACHE_PREFIX + VERSION

const PRECACHE = ['./index.html', './manifest.webmanifest', './favicon.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim())
      .then(() => {
        // Notifica as páginas abertas para poderem propor a atualização.
        self.clients.matchAll({ includeUncontrolled: true, type: 'window' }).then((clients) => {
          for (const client of clients) {
            client.postMessage({ type: 'SW_UPDATED', version: VERSION })
          }
        })
      }),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)

  // Nunca interferir com pedidos a outros domínios (Supabase).
  if (url.origin !== self.location.origin) return

  // Navegação: "network-first" com fallback para a shell em cache (offline).
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy))
          return res
        })
        .catch(() => caches.match('./index.html')),
    )
    return
  }

  // Recursos estáticos do mesmo domínio: "stale-while-revalidate".
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy))
          }
          return res
        })
        .catch(() => cached)
      return cached || network
    }),
  )
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})
