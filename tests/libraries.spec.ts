import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const editor = (page: Page) => page.getByRole('textbox', { name: 'Logo code editor' })
const file = (name: string, code: string) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(code) })
const importFiles = (page: Page, files: ReturnType<typeof file>[]) =>
  page.getByLabel('Logo library files', { exact: true }).setInputFiles(files)
const run = async (page: Page) => {
  await page.getByRole('button', { name: 'Run code', exact: true }).click()
  await expect(page.getByText('Nicely done. What will you try next?', { exact: true })).toBeVisible()
}
const suggestion = (page: Page, name: string) => page.locator('.cm-completionLabel')
  .filter({ hasText: new RegExp(`^${name}$`) })

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Drawing speed').selectOption('3')
})

test('imports a separate library without replacing code or drawing and autocompletes its functions', async ({ page }) => {
  await editor(page).fill('fd 7')
  await page.getByRole('button', { name: 'Rename file', exact: true }).click()
  await page.getByLabel('File name', { exact: true }).fill('My program')
  await page.getByLabel('File name', { exact: true }).press('Enter')
  await run(page)
  const choosing = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Import library', exact: true }).click()
  const chooser = await choosing
  await chooser.setFiles(file('steps.logo', 'to my_func :size ; A custom step\nfd :size\nend'))
  await expect(page.getByRole('button', { name: 'Remove library steps.logo' })).toBeVisible()
  await expect(editor(page)).toHaveText('fd 7')
  await expect(page.getByRole('button', { name: 'Rename file', exact: true })).toHaveText('My program.logo')
  await expect(page.getByTestId('turtle-y')).toHaveText('7')
  await expect(page.getByTestId('stage')).toHaveAttribute('data-segments', '1')

  await editor(page).fill('')
  await editor(page).pressSequentially('my')
  await expect(suggestion(page, 'my_func')).toBeVisible()
  const icon = page.locator('.cm-completionIcon-function.cm-completionIcon-custom')
  await expect(icon).toHaveCSS('color', 'rgb(255, 255, 255)')
  expect(await icon.evaluate(element => getComputedStyle(element, '::after').content)).toBe('"cf"')
  await expect(page.locator('.cm-completionDetail')).toHaveText('A custom step')
  await suggestion(page, 'my_func').click()
  await editor(page).press('End')
  await editor(page).pressSequentially(' 25')
  await expect(editor(page)).toHaveText('my_func 25')
  await run(page)
  await expect(page.getByTestId('turtle-y')).toHaveText('25')
})

test('hides private library helpers while keeping the single underscore public and helpers callable', async ({ page }) => {
  await importFiles(page, [file('helpers.logo',
    'to _helper ; Private helper\nfd 17\nend\nto _ ; Public underscore\n_helper\nend',
  )])
  await expect(page.locator('.library-list li')).toHaveCount(1)
  await editor(page).fill('_')
  await editor(page).press('Control+Space')
  await expect(suggestion(page, '_')).toBeVisible()
  await expect(suggestion(page, '_helper')).toHaveCount(0)
  await expect(page.locator('.cm-completionDetail')).toHaveText('Public underscore')
  await suggestion(page, '_').click()
  await run(page)
  await expect(page.getByTestId('turtle-y')).toHaveText('17')

  await editor(page).fill('to _helper ; Local helper\nend\n_he')
  await editor(page).press('Control+Space')
  await expect(suggestion(page, '_helper')).toBeVisible()
  await expect(page.locator('.cm-completionDetail')).toHaveText('Local helper')
})

test('reimports and removes libraries without stale functions or descriptions', async ({ page }) => {
  await editor(page).fill('my_func')
  await importFiles(page, [file('steps.logo', 'to my_func ; Original\nfd 10\nend\nto old_func\nend')])
  await run(page)
  await expect(page.getByTestId('turtle-y')).toHaveText('10')
  await importFiles(page, [file('steps.logo', 'to my_func ; Updated\nfd 30\nend')])
  await expect(page.locator('.library-list li')).toHaveCount(1)
  await run(page)
  await expect(page.getByTestId('turtle-y')).toHaveText('30')
  await editor(page).fill('my')
  await editor(page).press('Control+Space')
  await expect(page.locator('.cm-completionDetail')).toHaveText('Updated')
  await editor(page).press('Escape')
  await editor(page).fill('old_')
  await editor(page).press('Control+Space')
  await expect(suggestion(page, 'old_func')).toHaveCount(0)
  await page.getByRole('button', { name: 'Remove library steps.logo' }).click()
  await editor(page).fill('my')
  await editor(page).press('Control+Space')
  await expect(suggestion(page, 'my_func')).toHaveCount(0)
  await editor(page).fill('my_func')
  await page.getByRole('button', { name: 'Run code', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText("doesn't know “my_func”")
})

test('persists multiple libraries, resolves cross-library calls and keeps them on canvas reset', async ({ page }) => {
  await editor(page).fill('walk')
  await importFiles(page, [
    file('walk.logo', 'to walk\nstep\nend\nto step\nfd 1\nend'),
    file('step.logo', 'to step\nfd 20\nend'),
  ])
  await expect(page.locator('.library-list li')).toHaveCount(2)
  await expect(page.getByRole('status', { name: 'Saved on this device', exact: true })).toBeVisible()
  await page.reload()
  await expect(editor(page)).toHaveText('walk')
  await expect(page.locator('.library-list li')).toHaveCount(2)
  await run(page)
  await expect(page.getByTestId('turtle-y')).toHaveText('20')
  await page.getByRole('button', { name: 'Reset', exact: true }).click()
  await expect(page.locator('.library-list li')).toHaveCount(2)
  await editor(page).fill('to step\nfd 35\nend\nwalk')
  await run(page)
  await expect(page.getByTestId('turtle-y')).toHaveText('35')
})

test('exports a standalone program and clears attachments when opening another project', async ({ page }) => {
  const definitions = 'to my_func ; From the library\nfd 28\nend ; trailing comment'
  await editor(page).fill('my_func')
  await importFiles(page, [file('steps.logo', definitions)])
  await expect(page.locator('.library-list li')).toHaveCount(1)
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save code', exact: true }).click()
  const download = await downloading
  const stream = await download.createReadStream()
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  const code = Buffer.concat(chunks).toString()
  expect(code).toBe(`${definitions}\n\nmy_func`)
  await page.getByLabel('Logo file', { exact: true }).setInputFiles(file('standalone.logo', code))
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(page.locator('.library-list li')).toHaveCount(0)
  await run(page)
  await expect(page.getByTestId('turtle-y')).toHaveText('28')
})

test('reports malformed libraries by filename and never executes top-level library commands', async ({ page }) => {
  await editor(page).fill('fd 5')
  await importFiles(page, [file('unsafe.logo', 'fd 100\nto my_func\nfd 20\nend')])
  await expect(page.getByRole('button', { name: 'Remove library unsafe.logo' })).toBeVisible()
  await expect(page.getByTestId('turtle-y')).toHaveText('0')
  await page.getByRole('button', { name: 'Run code', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Library “unsafe.logo”: Libraries can only contain')
  await expect(page.getByTestId('turtle-y')).toHaveText('0')
  await expect(page.getByTestId('stage')).toHaveAttribute('data-segments', '0')
  await page.getByRole('button', { name: 'Remove library unsafe.logo' }).click()
  await importFiles(page, [file('broken.logo', 'to missing_end\nfd 10')])
  await expect(page.getByRole('button', { name: 'Remove library broken.logo' })).toBeVisible()
  await page.getByRole('button', { name: 'Run code', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Library “broken.logo”: Your new command needs an end.')
  await expect(editor(page)).toHaveText('fd 5')
})

test('rejects binary and oversized combined imports without changing existing libraries', async ({ page }) => {
  await editor(page).fill('fd 5')
  await importFiles(page, [file('good.logo', 'to my_func\nend')])
  await expect(page.locator('.library-list li')).toHaveCount(1)
  await importFiles(page, [file('binary.logo', '\0')])
  await expect(page.getByText('Choose a plain-text Logo file with fewer than 40,000 characters.', { exact: true })).toBeVisible()
  await expect(page.locator('.library-list li')).toHaveText(['good.logo'])
  await importFiles(page, [file('large.logo', ';'.padEnd(39_990, 'x'))])
  await expect(page.getByText('Your code and libraries together must stay under 40,000 characters.', { exact: true })).toBeVisible()
  await expect(page.locator('.library-list li')).toHaveText(['good.logo'])
  await expect(editor(page)).toHaveText('fd 5')
})

test('keeps library controls localized and accessible on narrow screens', async ({ page }) => {
  const name = `${'long-library-'.repeat(12)}.logo`
  await importFiles(page, [file(name, 'to my_func ; User description\nend')])
  await expect(page.locator('.library-list li')).toHaveCount(1)
  await page.getByLabel('Language', { exact: true }).selectOption('el')
  await expect(page.getByRole('button', { name: 'Εισαγωγή βιβλιοθήκης', exact: true })).toBeVisible()
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(page.getByRole('button', { name: `Αφαίρεση βιβλιοθήκης ${name}`, exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
  }
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  expect(results.violations.map(({ id, nodes }) => ({ id, elements: nodes.map(node => node.target) }))).toEqual([])
})
