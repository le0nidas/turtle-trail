import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

interface Count { path: string; title: string; event: boolean; no_session?: boolean }
const counts = (page: Page) => page.evaluate(() =>
  (window as Window & { analyticsCounts?: Count[] }).analyticsCounts ?? [])

// No requests reach GoatCounter or pollute production analytics during these tests.
const counterScript = `
  window.analyticsCounts = [];
  window.goatcounter = {
    count: data => window.analyticsCounts.push(data),
    filter: () => false
  };
  const settings = JSON.parse(document.currentScript.dataset.goatcounterSettings || '{}');
  if (!settings.no_onload) window.goatcounter.count({path: '/', event: false});
`

for (const delayed of [false, true]) {
  test(`tracks section views and exercise actions without user content (delayed: ${delayed})`, async ({ page }) => {
    let release!: () => void
    const ready = new Promise<void>(resolve => { release = resolve })
    await page.route('https://gc.zgo.at/count.js', async route => {
      if (delayed) await ready
      await route.fulfill({ contentType: 'application/javascript', body: counterScript })
    })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Playground', exact: true }).click()
    await page.getByRole('button', { name: 'Exercises', exact: true }).click()
    await page.getByRole('button', { name: 'Exercises', exact: true }).click()
    await page.getByRole('button', { name: 'Create exercise', exact: true }).click()
    release()
    await expect.poll(() => counts(page)).toEqual([
      { path: '/en/playground', title: 'Playground (en)', event: false },
      { path: '/en/exercises', title: 'Exercises (en)', event: false },
      { path: 'en/exercise-create', title: 'exercise-create (en)', event: true, no_session: true },
    ])
    await page.getByLabel('Exercise title', { exact: true }).fill('Private exercise title')
    await page.getByLabel('Instructions', { exact: true }).fill('Private instructions')
    await page.getByRole('button', { name: 'Save exercise', exact: true }).click()
    await page.getByRole('button', { name: 'Test exercise', exact: true }).click()
    await page.getByRole('textbox', { name: 'Logo code editor' }).fill('print "PRIVATE_CODE')
    await page.getByRole('button', { name: 'Run code', exact: true }).click()
    await page.getByRole('button', { name: 'Playground', exact: true }).click()
    await expect.poll(async () => (await counts(page)).map(data => data.path)).toEqual([
      '/en/playground', '/en/exercises', 'en/exercise-create', 'en/exercise-save', 'en/exercise-test', 'en/exercise-run', '/en/playground',
    ])
    const payload = JSON.stringify(await counts(page))
    expect(payload).not.toContain('Private')
    expect(payload).not.toContain('PRIVATE_CODE')
  })
}

test('keeps exercise creation usable if analytics is blocked', async ({ page }) => {
  await page.route('https://gc.zgo.at/count.js', route => route.abort())
  await page.goto('/')
  await page.getByRole('button', { name: 'Exercises', exact: true }).click()
  await page.getByRole('button', { name: 'Create exercise', exact: true }).click()
  await expect(page.getByLabel('Exercise title', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save exercise', exact: true })).toBeEnabled()
})

test('tracks Playground controls and language without content', async ({ page }) => {
  await page.route('https://gc.zgo.at/count.js', route =>
    route.fulfill({ contentType: 'application/javascript', body: counterScript }))
  await page.goto('/')
  await page.getByRole('button', { name: 'New', exact: true }).click()
  if (await page.getByRole('dialog').count()) {
    await page.getByRole('button', { name: 'Keep editing', exact: true }).click()
  }
  const opening = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open Logo file', exact: true }).click()
  await opening
  const importing = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Import library', exact: true }).click()
  const chooser = await importing
  await chooser.setFiles({
    name: 'PRIVATE_LIBRARY.logo', mimeType: 'text/plain',
    buffer: Buffer.from('to private_function\nfd 5\nend'),
  })
  await expect(page.locator('.library-list')).toContainText('PRIVATE_LIBRARY.logo')
  await page.getByRole('button', { name: 'Libraries', exact: true }).click()
  await page.getByRole('button', { name: 'Import shapes.logo', exact: true }).click()
  await page.getByRole('button', { name: 'Close dialog', exact: true }).click()
  await page.getByRole('button', { name: 'Toggle drawing preview', exact: true }).click()
  await page.getByRole('button', { name: 'Toggle canvas grid', exact: true }).click()
  await page.getByLabel('Drawing speed', { exact: true }).selectOption('3')
  await page.getByLabel('Search commands', { exact: true }).fill('PRIVATE_QUERY')
  await page.getByLabel('Command category', { exact: true }).focus()
  await page.getByLabel('Language', { exact: true }).selectOption('el')
  await page.getByRole('button', { name: 'Βιβλιοθήκες', exact: true }).click()
  await expect.poll(async () => (await counts(page)).map(data => data.path)).toEqual(expect.arrayContaining([
    '/en/playground', 'en/playground-new', 'en/playground-open', 'en/playground-import-library',
    'en/playground-library-imported', 'en/playground-libraries', 'en/playground-library-add',
    'en/playground-preview-on', 'en/playground-grid-off', 'en/playground-speed-change',
    'en/playground-command-search', 'el/site-language', '/el/playground', 'el/playground-libraries',
  ]))
  const payload = JSON.stringify(await counts(page))
  expect(payload).not.toContain('PRIVATE_')
  expect(payload).not.toContain('private_function')
})
