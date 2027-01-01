import fs from 'node:fs'
import { expect, test } from '@playwright/test'

const email = process.env.E2E_EMAIL!
const password = process.env.E2E_PASSWORD!
const recovery = fs.readFileSync(process.env.E2E_RECOVERY_FILE!, 'utf8').trim()

test('relogin no mesmo dispositivo', async ({ page }) => {
  await page.goto('./')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Palavra-passe').fill(password)
  await page.getByRole('button', { name: 'Iniciar sessão' }).click()

  const heading = page.getByRole('heading', { name: /Visitas a clientes/ })
  const recover = page.getByRole('button', { name: /Tenho um código de recuperação/ })
  await expect(heading.or(recover).first()).toBeVisible({ timeout: 30_000 })
  console.log('1.º login -> aguardar autorização?', await recover.isVisible())
  if (await recover.isVisible()) {
    await recover.click()
    await page.getByLabel('Código de recuperação').fill(recovery)
    await page.getByRole('button', { name: 'Descodificar' }).click()
  }
  await expect(heading).toBeVisible({ timeout: 30_000 })

  // Inspecionar IndexedDB
  const idb = async () =>
    page.evaluate(
      () =>
        new Promise((resolve) => {
          const req = indexedDB.open('gestao-visitas')
          req.onsuccess = () => {
            const db = req.result
            const tx = db.transaction('kv', 'readonly')
            const store = tx.objectStore('kv')
            const keysReq = store.getAllKeys()
            keysReq.onsuccess = () => resolve(keysReq.result)
          }
          req.onerror = () => resolve(['ERRO'])
        }),
    )
  console.log('IndexedDB chaves depois de recuperar:', await idb())

  // Logout pelo menu do utilizador
  await page.getByRole('button', { name: 'Menu do utilizador' }).click()
  await page.getByRole('menuitem', { name: 'Terminar sessão' }).click()
  await expect(page.getByRole('button', { name: 'Iniciar sessão' })).toBeVisible({ timeout: 15_000 })
  console.log('IndexedDB chaves depois de logout:', await idb())
  const ls = await page.evaluate(() => Object.keys(localStorage))
  console.log('localStorage depois de logout:', ls)

  // Segundo login
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Palavra-passe').fill(password)
  await page.getByRole('button', { name: 'Iniciar sessão' }).click()
  await expect(heading.or(recover).first()).toBeVisible({ timeout: 30_000 })
  await page.waitForTimeout(1500)
  console.log('2.º login -> aguardar autorização?', await recover.isVisible(), '| heading visível?', await heading.isVisible())
  console.log('IndexedDB chaves no 2.º login:', await idb())
  const pendingText = await page.locator('code').first().innerText().catch(() => '(sem fingerprint)')
  console.log('fingerprint mostrada:', pendingText)
})
