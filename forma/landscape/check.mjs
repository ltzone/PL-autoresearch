import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { emptyActivity } from '../shared/workspace.mjs'
const base = process.argv[2] || 'http://127.0.0.1:4186'
const b = JSON.parse(
  readFileSync(
    process.argv[3] ||
      new URL('../../protocol/examples/landscape.json', import.meta.url),
  ),
)
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
})
const errors = []
try {
  const p = await browser.newPage()
  p.setDefaultTimeout(6000)
  p.on('pageerror', (e) => errors.push(e.message))
  let a = emptyActivity(),
    sha = 1
  await p.route('https://api.github.com/**', async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname
    const file = (x) => ({
      content: Buffer.from(JSON.stringify(x)).toString('base64'),
      encoding: 'base64',
      type: 'file',
      sha: String(sha),
    })
    let json
    if (path === '/user') json = { id: 1 }
    else if (path === '/repos/test/demo')
      json = { private: true, default_branch: 'main', owner: { id: 1 } }
    else if (path.endsWith('/bundle.json')) json = file(b)
    else if (path.endsWith('/activity.json')) {
      if (req.method() === 'PUT') {
        const input = req.postDataJSON()
        assert.equal(input.sha, String(sha))
        a = JSON.parse(Buffer.from(input.content, 'base64').toString())
        json = { content: { sha: String(++sha) } }
      } else json = file(a)
    } else throw Error('Unexpected GitHub path')
    await route.fulfill({ json })
  })
  const click = (label) =>
    p.getByRole('button', { name: label }).first().click()
  const nav = async (label) => {
    if (await p.locator('.burger').isVisible()) await click('Menu')
    await p.locator('nav button').filter({ hasText: label }).click()
  }
  await p.goto(base)
  await click('Explore a synthetic')
  await nav('Inbox')
  await p.locator('.line').first().click()
  await p.locator('.detail').waitFor()
  await p.keyboard.press('Escape')
  await click('Exit example')
  await p.locator('[name=repo]').fill('test/demo')
  await p.locator('[name=landscape]').fill(b.landscape.id)
  await p.locator('[name=key]').fill('mock')
  await click('Open landscape')
  await nav('Ideas')
  assert.equal(await p.locator('.desk .line').count(), b.ideas.length)
  await p.locator('.desk .line').first().click()
  await click('Queue E1')
  await click('Cancel queued')
  await click('Retry')
  await click('Cancel queued')
  assert.equal(a.tasks[0].status, 'cancelled')
  await p.keyboard.press('Escape')
  await nav('Matrix')
  await p.locator('td button').first().click()
  await p.locator('.detail').waitFor()
  await p.keyboard.press('Escape')
  await nav('Lineage')
  assert.equal(await p.locator('.desk .line').count(), b.papers.length)
  await p.setViewportSize({ width: 390, height: 810 })
  await nav('Literature')
  await p.locator('.line').first().click()
  await p.locator('.detail').waitFor()
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    390,
  )
  assert.deepEqual(errors, [])
  console.log(
    'Landscape passed with a simulated GitHub API:',
    b.papers.length,
    'papers and',
    b.ideas.length,
    'ideas',
  )
} finally {
  await browser.close()
}
