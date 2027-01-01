/**
 * Registo do Service Worker (apenas em produção, para não interferir com o
 * servidor de desenvolvimento/HMR).
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD) return
  if (!('serviceWorker' in navigator)) return

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .catch(() => {
        // Falha silenciosa: a app continua a funcionar sem SW/PWA.
      })
  })
}
