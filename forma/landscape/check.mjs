import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { emptyActivity, turnPrefix } from '../shared/workspace.mjs'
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
  const p = await browser.newPage({ locale: 'en-US', colorScheme: 'light' })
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
  await click('切换到中文')
  await p.getByRole('heading', { name: '打开工作区' }).waitFor()
  await click('切换到深色模式')
  await p.getByRole('combobox', { name: '字体' }).selectOption('serif')
  await p.reload()
  assert.equal(await p.locator('html').getAttribute('data-font'), 'serif')
  assert.equal(await p.locator('html').getAttribute('data-theme'), 'dark')
  await click('浏览模拟示例')
  await nav('收件箱')
  await p.locator('.line').first().click()
  await p.getByText('研究日志').waitFor()
  await p
    .locator('.detail')
    .getByRole('button', { name: 'Switch to English' })
    .click()
  await p.getByText('Research log').waitFor()
  const font = p.locator('.detail').getByRole('combobox', { name: 'Font' })
  for (const [id, family] of [
    ['mono', 'monospace'],
    ['system', 'system-ui'],
    ['serif', 'Georgia'],
    ['inter', 'Inter Variable'],
  ]) {
    await font.selectOption(id)
    assert.ok(
      (
        await p
          .locator('.detail article')
          .evaluate((el) => getComputedStyle(el).fontFamily)
      ).includes(family),
    )
  }
  assert.equal(
    await p
      .locator('.detail')
      .evaluate((el) => getComputedStyle(el).colorScheme),
    'dark',
  )
  await p
    .locator('.detail')
    .getByRole('button', { name: 'Switch to light mode' })
    .click()
  assert.equal(await p.locator('html').getAttribute('data-theme'), 'light')
  await p.keyboard.press('Escape')
  await click('Exit example')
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
  assert.equal(a.tasks[0].budget_minutes, undefined)
  await click('Open idea to start')
  await p.getByRole('button', { name: 'Continuous', exact: true }).click()
  const minutes = p.locator('[name=minutes]')
  assert.equal(await minutes.inputValue(), '30')
  for (const invalid of ['', '0', '241', '1.5']) {
    await minutes.fill(invalid)
    await click('Queue timed E1')
    assert.equal(a.tasks.length, 1)
  }
  await minutes.fill('12')
  await click('Queue timed E1')
  await p.getByText('Timer starts at first pickup.').waitFor()
  const task = a.tasks[1]
  assert.equal(task.budget_minutes, 12)
  task.status = 'running'
  const link = 'https://app.t3.codes/threads/example/mcp%3Alaunch%3Atest'
  a.events.push({
    id: 'link',
    run_id: 'sample',
    sequence: 1,
    kind: 'progress',
    text:
      turnPrefix +
      JSON.stringify({
        id: 'sample',
        threadId: 'mcp:launch:test',
        runId: 'round',
        projectId: 'project',
        link: '[Synthetic](t3-thread://v2/example/mcp:launch:test)',
      }),
  })
  a.runs.push({
    id: 'sample',
    task_id: task.id,
    status: 'running',
    started_at: new Date().toISOString(),
  })
  a.events.push({
    id: 'test',
    run_id: 'sample',
    sequence: 1,
    kind: 'finding',
    text: [
      '## Saved example',
      '',
      'Given $x : A$ and \\(y : B\\), check the pair.',
      '',
      '$$A \\cap B$$',
      '',
      '\\[',
      '\\frac{\\Gamma \\vdash x:A}{\\Gamma \\vdash x:A \\land A}',
      '\\]',
      '',
      '$$',
      '\\sqrt{a^2 + b^2}',
      '$$',
      '',
      'Literal \x60\\(x\\)\x60 and broken $\\frac{$.',

      '',
      '**Finding** with `x : A`.',
      '',
      '- First case',
      '- Second case',
      '',
      '> Check the base rule.',
      '',
      '| Rule | Status |',
      '| --- | --- |',
      '| Projection | Open |',
      '',
      '```lean',
      'def exampleName := "**literal**"',
      '-- $x$ and \\[foo\\]',
      '```',
      '',
      '[Source](https://example.org/paper)',
      '![Remote image](https://example.org/image.png)',
      '<b>literal HTML</b>',
    ].join('\n'),
  })
  sha++
  const refresh = () => p.locator('button[title="Refresh tasks"]').click()
  await p.keyboard.press('Escape')
  await refresh()
  await nav('Tasks')
  await p.locator('.desk .line').first().click()
  await p.getByRole('progressbar').waitFor()
  assert.equal(
    await p.getByRole('link', { name: 'Open in T3' }).getAttribute('href'),
    link,
  )
  const message = p.locator('.edge .message').first()
  await message.getByRole('heading', { name: 'Saved example' }).waitFor()
  await message.locator('.katex-display').first().waitFor()
  assert.equal(await message.locator('.katex-display').count(), 3)
  assert.equal(await message.locator('.katex').count(), 5)
  assert.equal(await message.locator('.katex-error').count(), 1)
  assert.equal(await message.locator('math mfrac').count(), 1)
  assert.equal(await message.locator('math msqrt').count(), 1)
  assert.equal(await message.locator('p code').first().textContent(), '\\(x\\)')
  assert.ok(
    (await message.locator('pre code').textContent()).includes(
      '$x$ and \\[foo\\]',
    ),
  )
  assert.equal(await message.locator('strong').innerText(), 'Finding')
  assert.equal(await message.locator('li').count(), 2)
  assert.equal(await message.locator('table td').count(), 2)
  assert.equal(
    await message.locator('blockquote').innerText(),
    'Check the base rule.',
  )
  assert.match(
    await message.locator('pre code').textContent(),
    /[*][*]literal[*][*]/,
  )
  assert.equal(
    await message.locator('a').getAttribute('rel'),
    'noopener noreferrer',
  )
  assert.equal(await message.locator('img,b').count(), 0)
  await p.evaluate(() => document.fonts.ready)
  assert.ok(
    await p.evaluate(() =>
      Array.from(document.fonts).some(
        (f) => f.family.includes('KaTeX_Main') && f.status === 'loaded',
      ),
    ),
  )
  await p.setViewportSize({ width: 390, height: 810 })
  assert.ok(
    await p
      .locator('.detail')
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  )
  await p.setViewportSize({ width: 1280, height: 720 })
  await click('Stop exploration')
  await p.getByText('Stop requested. Waiting for runner.').waitFor()
  assert.equal(a.events.at(-1).text, 'Stop requested by researcher.')
  a.tasks[1].status = 'cancelled'
  sha++
  await p.keyboard.press('Escape')
  await refresh()
  await nav('Ideas')
  await p.locator('.desk .line').first().click()
  await p.getByRole('button', { name: 'Continuous', exact: true }).click()
  await p.getByLabel('Continue from the latest report').check()
  await click('Queue timed E1')
  await p.getByText('Timer starts at first pickup.').waitFor()
  assert.deepEqual(a.explorations.at(-1).parent_ids, [task.exploration_id])
  assert.equal(a.tasks.at(-1).budget_minutes, 30)
  await click('Cancel queued')
  assert.equal(await p.getByRole('button', { name: 'Retry' }).count(), 0)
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
  await p.locator('.detail select').selectOption('mono')
  assert.ok(
    await p
      .locator('.detail header')
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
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
