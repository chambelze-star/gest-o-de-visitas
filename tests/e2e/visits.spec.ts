// Testes end-to-end (Playwright) contra um Supabase real.
//
// Requerem:
//   E2E_EMAIL / E2E_PASSWORD  - credenciais de um utilizador (admin na 1.ª execução)
//   E2E_RECOVERY_FILE         - (opcional) ficheiro onde o código de recuperação é
//                               guardado na inicialização e lido em execuções seguintes
//   E2E_RECOVERY_CODE         - (opcional) código de recuperação, alternativa ao ficheiro
//   E2E_BASE_URL              - (opcional) URL da aplicação publicada (ex.: GitHub Pages)
//
// A primeira execução contra um projeto novo inicializa a cifragem (administrador)
// e guarda o código de recuperação no ficheiro indicado. NÃO commitir esse ficheiro.
import fs from 'node:fs'
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'

const email = process.env.E2E_EMAIL
const password = process.env.E2E_PASSWORD
const recoveryFile = process.env.E2E_RECOVERY_FILE

test.describe.configure({ mode: 'serial' })
test.skip(!email || !password, 'Requer E2E_EMAIL e E2E_PASSWORD (Supabase real).')

function readRecovery(): string | undefined {
  if (process.env.E2E_RECOVERY_CODE) return process.env.E2E_RECOVERY_CODE
  if (recoveryFile && fs.existsSync(recoveryFile)) {
    const v = fs.readFileSync(recoveryFile, 'utf8').trim()
    if (v) return v
  }
  return undefined
}

let recoveryCode: string | undefined = readRecovery()

// Sufixo único por execução (os testes podem correr contra uma BD com registos anteriores).
const runId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`

async function login(page: Page) {
  // './' resolve relativamente a baseURL (funciona em / e em /gest-o-de-visitas/ no GitHub Pages).
  await page.goto('./')
  await page.getByLabel('Email').fill(email!)
  await page.getByLabel('Palavra-passe').fill(password!)
  await page.getByRole('button', { name: 'Iniciar sessão' }).click()
}

/** Percorre o arranque (inicializar cifragem / recuperar / já pronto) até à lista de visitas. */
async function reachVisits(page: Page) {
  const init = page.getByRole('button', { name: /Inicializar cifragem/ })
  const recover = page.getByRole('button', { name: /Tenho um código de recuperação/ })
  const heading = page.getByRole('heading', { name: /Visitas a clientes/ })

  await expect(init.or(recover).or(heading).first()).toBeVisible({ timeout: 30_000 })

  if (await init.isVisible()) {
    // Primeiro arranque: o administrador inicializa a chave e recebe o código.
    await init.click()
    const code = page.getByLabel('Código de recuperação')
    await expect(code).toBeVisible({ timeout: 30_000 })
    recoveryCode = (await code.innerText()).trim()
    if (recoveryFile) fs.writeFileSync(recoveryFile, recoveryCode, 'utf8')
    await page.getByLabel('Guardei o código num local seguro.').check()
    await page.getByRole('button', { name: 'Concluir configuração' }).click()
  } else if (await recover.isVisible()) {
    // Dispositivo novo: desbloqueia com o código de recuperação.
    if (!recoveryCode) {
      throw new Error(
        'A conta já tem cifragem inicializada. Defina E2E_RECOVERY_CODE ou E2E_RECOVERY_FILE.',
      )
    }
    await recover.click()
    await page.getByLabel('Código de recuperação').fill(recoveryCode)
    await page.getByRole('button', { name: 'Descodificar' }).click()
  }

  await expect(heading).toBeVisible({ timeout: 30_000 })
}

async function newAuthorizedContext(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext()
  const page = await context.newPage()
  await login(page)
  await reachVisits(page)
  return context
}

function rowFor(page: Page, name: string) {
  // A tabela (desktop) e os cartões (mobile) estão ambos no DOM; só um está visível.
  return page.locator('tr:visible, article:visible').filter({ hasText: name })
}

function editDialog(page: Page, title: 'Nova visita' | 'Editar visita') {
  return page.getByRole('dialog', { name: title })
}

async function addVisit(page: Page, name: string, extra: { resultado?: string; observacoes?: string } = {}) {
  await page.getByRole('button', { name: 'Adicionar visita' }).click()
  const dlg = editDialog(page, 'Nova visita')
  await expect(dlg).toBeVisible()
  await dlg.getByLabel('Nome do cliente').fill(name)
  await dlg.getByLabel('Telefone').fill('910 000 000')
  await dlg.getByLabel('Morada').fill('Rua de Teste 1')
  if (extra.resultado) await dlg.getByLabel('Resultado').fill(extra.resultado)
  if (extra.observacoes) await dlg.getByLabel('Observações').fill(extra.observacoes)
  await dlg.getByRole('button', { name: 'Guardar' }).click()
  await expect(dlg).toHaveCount(0, { timeout: 15_000 })
}

test('administrador: inicialização, criação, pesquisa e persistência', async ({ page }) => {
  await login(page)
  await reachVisits(page)

  // Nome único por execução para não colidir com registos de execuções anteriores.
  const name = `Cliente de Teste E2E ${runId}`
  await addVisit(page, name, {
    resultado: 'Visita agendada',
    observacoes: 'Primeira linha\nSegunda linha',
  })

  await expect(rowFor(page, name).first()).toBeVisible({ timeout: 15_000 })
  await expect(rowFor(page, name).first()).toContainText('910 000 000')
  await expect(rowFor(page, name).first()).toContainText('Visita agendada')

  // Pesquisa
  const search = page.getByLabel('Pesquisar')
  await search.fill(name)
  await expect(rowFor(page, name).first()).toBeVisible()
  await search.fill('inexistente-xyz-123')
  await expect(page.getByText('Sem registos para mostrar.').filter({ visible: true })).toBeVisible()
  await search.fill('')
  await expect(rowFor(page, name).first()).toBeVisible()

  // Persistência: recarregar mantém sessão, chaves do dispositivo e dados decifrados.
  await page.reload()
  await expect(page.getByRole('heading', { name: /Visitas a clientes/ })).toBeVisible({
    timeout: 30_000,
  })
  await expect(rowFor(page, name).first()).toBeVisible({ timeout: 20_000 })
})

test('sincronização em tempo real entre dois dispositivos', async ({ browser }) => {
  const ctxA = await newAuthorizedContext(browser)
  const ctxB = await newAuthorizedContext(browser)
  const a = ctxA.pages()[0]!
  const b = ctxB.pages()[0]!

  // Criar em A -> aparece em B sem recarregar (WebSocket Realtime).
  const name = `Cliente Sync E2E ${runId}`
  await addVisit(a, name, { resultado: 'Criado em A' })
  await expect(rowFor(b, name).first()).toBeVisible({ timeout: 20_000 })

  // Editar em B -> A recebe a atualização.
  const rowB = rowFor(b, name).first()
  await rowB.getByRole('button', { name: 'Editar' }).click()
  const dlgB = editDialog(b, 'Editar visita')
  await expect(dlgB).toBeVisible()
  await dlgB.getByLabel('Resultado').fill('Atualizado em B')
  await dlgB.getByRole('button', { name: 'Guardar' }).click()
  await expect(dlgB).toHaveCount(0, { timeout: 15_000 })
  await expect(rowFor(a, name).first()).toContainText('Atualizado em B', { timeout: 20_000 })

  // Eliminar em A -> desaparece em B.
  await rowFor(a, name).first().getByRole('button', { name: 'Eliminar' }).click()
  await a.getByRole('dialog').getByRole('button', { name: 'Eliminar', exact: true }).click()
  await expect(rowFor(a, name)).toHaveCount(0, { timeout: 15_000 })
  await expect(rowFor(b, name)).toHaveCount(0, { timeout: 20_000 })

  await ctxA.close()
  await ctxB.close()
})

test('edição simultânea: conflito detetado e resolução por substituição', async ({ browser }) => {
  const ctxA = await newAuthorizedContext(browser)
  const ctxB = await newAuthorizedContext(browser)
  const a = ctxA.pages()[0]!
  const b = ctxB.pages()[0]!

  const name = `Cliente Conflito E2E ${runId}`
  await addVisit(a, name, { resultado: 'Original' })
  await expect(rowFor(b, name).first()).toBeVisible({ timeout: 20_000 })

  // Ambos abrem o formulário de edição (mesma versão).
  await rowFor(a, name).first().getByRole('button', { name: 'Editar' }).click()
  await rowFor(b, name).first().getByRole('button', { name: 'Editar' }).click()
  const dlgA = editDialog(a, 'Editar visita')
  const dlgB = editDialog(b, 'Editar visita')
  await expect(dlgA).toBeVisible()
  await expect(dlgB).toBeVisible()

  // A grava primeiro (versão 2).
  await dlgA.getByLabel('Resultado').fill('Gravado por A')
  await dlgA.getByRole('button', { name: 'Guardar' }).click()
  await expect(dlgA).toHaveCount(0, { timeout: 15_000 })
  await expect(rowFor(a, name).first()).toContainText('Gravado por A', { timeout: 15_000 })
  await expect(rowFor(b, name).first()).toContainText('Gravado por A', { timeout: 20_000 })

  // B grava com a versão antiga -> conflito.
  await dlgB.getByLabel('Resultado').fill('Gravado por B')
  await dlgB.getByRole('button', { name: 'Guardar' }).click()
  const conflict = b.getByRole('dialog', { name: 'Conflito de edição' })
  await expect(conflict).toBeVisible({ timeout: 15_000 })

  await conflict.getByRole('button', { name: 'Substituir com a minha edição' }).click()
  await expect(conflict).toHaveCount(0, { timeout: 15_000 })
  await expect(dlgB).toHaveCount(0, { timeout: 15_000 })
  await expect(rowFor(b, name).first()).toContainText('Gravado por B', { timeout: 15_000 })
  await expect(rowFor(a, name).first()).toContainText('Gravado por B', { timeout: 20_000 })

  await ctxA.close()
  await ctxB.close()
})

test('exportação: descarrega ficheiro Excel (.xlsx) com os registos apresentados', async ({ page }) => {
  await login(page)
  await reachVisits(page)

  const name = `Cliente Export E2E ${runId}`
  await addVisit(page, name, { resultado: 'Para exportar', observacoes: 'Linha A\nLinha B' })
  await expect(rowFor(page, name).first()).toBeVisible({ timeout: 15_000 })

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exportar Excel' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/^visitas-\d{4}-\d{2}-\d{2}\.xlsx$/)

  const filePath = await download.path()
  const bytes = fs.readFileSync(filePath)
  // Pacote ZIP (assinatura PK) com as partes de um .xlsx
  expect(bytes.subarray(0, 4).toString('latin1')).toBe('PK\x03\x04')
  const raw = bytes.toString('utf8')
  expect(raw).toContain('[Content_Types].xml')
  expect(raw).toContain('xl/workbook.xml')
  expect(raw).toContain('xl/worksheets/sheet1.xml')
  // A folha é guardada sem compressão: os valores exportados aparecem no ficheiro.
  expect(raw).toContain('Data da visita')
  expect(raw).toContain(name)
  expect(raw).toContain('Para exportar')
  expect(raw).toContain('Linha A\nLinha B')
})

test('administração: painel lista utilizador admin e dispositivos', async ({ page }) => {
  await login(page)
  await reachVisits(page)

  await page.getByRole('button', { name: 'Administração' }).click()
  const dialog = page.getByRole('dialog', { name: 'Administração' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('Utilizadores autorizados')).toBeVisible()
  await expect(dialog.getByText(email!, { exact: true }).first()).toBeVisible({ timeout: 15_000 })
  await expect(dialog.getByText('Dispositivos a aguardar autorização')).toBeVisible()
  await expect(dialog.getByText(/Versão atual da chave/)).toBeVisible()
  await dialog.getByRole('button', { name: 'Fechar' }).click()
  await expect(dialog).toHaveCount(0)
})
