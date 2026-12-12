// Exercise the signed-in flow without sending an access code or research data.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN })
try {
  const p = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1280, height: 800 } })
  const errors = []
  p.on('pageerror', (error) => errors.push(error.message))
  let workspace = null
  let request
  const fake = 'forma_' + 'a'.repeat(64)
  await p.route('**/api/**', async (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    if (req.headers().authorization !== 'Bearer ' + fake) return route.fulfill({ status: 401 })
    if (path === '/api/workspace') {
      if (req.method() === 'PUT') {
        workspace = req.postDataJSON().lab
        return route.fulfill({ json: { ok: true } })
      }
      return route.fulfill({ json: { lab: workspace, alias: 'demo', model: 'test-model' } })
    }
    if (path === '/api/runs') {
      request = req.postDataJSON()
      return route.fulfill({ json: { id: request.id } })
    }
    if (path === '/api/run')
      return route.fulfill({
        json: {
          status: 'done',
          result: { model: 'test-model', output: '合并分派概述\n---\n1 ,, 2\n---\n是否允许交换分支？' },
        },
      })
    return route.abort()
  })
  p.setDefaultTimeout(10000)
  await p.goto(process.argv[2] || 'http://127.0.0.1:4173')
  const button = (name) => p.getByRole('button', { name, exact: true }).first().click()
  await button('登录')
  await p.fill('dialog input[type=password]', fake)
  await p.locator('dialog input[type=checkbox]').check()
  await p.locator('dialog .primary').click()
  await p.waitForSelector('dialog', { state: 'detached' })
  await button('新建项目')
  await p.fill('input[name=name]', '合并分派')
  await p.fill('textarea[name=goal]', '保留确定性')
  await p
    .locator('input[type=file]')
    .setInputFiles({ name: 'merge.md', mimeType: 'text/markdown', buffer: Buffer.from('Γ ⊢ e : A & B') })
  await button('创建并开始讨论')
  await p.waitForSelector('.agent p:text("是否允许交换分支")')
  assert.equal(request.spec.blocks[1].text, 'Γ ⊢ e : A & B')
  assert.deepEqual(request.context, [])
  assert.equal(request.mode, 'theory')
  assert.match(request.question, /Simplified Chinese/)
  assert.equal(await p.locator('.human p').innerText(), '保留确定性')
  assert.deepEqual(await p.locator('.paper p').allTextContents(), [
    '保留确定性',
    '合并分派概述',
    '1 ,, 2',
    'Γ ⊢ e : A & B',
  ])
  await p.locator('.human .version').click()
  assert.deepEqual(await p.locator('.paper p').allTextContents(), ['保留确定性', 'Γ ⊢ e : A & B'])
  assert.deepEqual(errors, [])
  console.log('Online project initialization passed')
} finally {
  await browser.close()
}
