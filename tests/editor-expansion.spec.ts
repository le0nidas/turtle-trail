import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const editor = (page: Page) => page.getByRole('textbox', { name: 'Logo code editor' })
const expand = (page: Page) => page.getByRole('button', { name: 'Expand editor', exact: true })
const shrink = (page: Page) => page.getByRole('button', { name: 'Shrink editor', exact: true })

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('expands and shrinks the editor without losing code or undo history', async ({ page }) => {
  const panel = page.locator('.editor-panel')
  const original = await panel.boundingBox()
  await expect(expand(page)).toHaveAttribute('aria-expanded', 'false')
  await expand(page).click()
  await expect(shrink(page)).toHaveAttribute('aria-expanded', 'true')
  await expect(panel).toHaveCSS('position', 'fixed')
  const enlarged = await panel.boundingBox()
  expect(enlarged!.width).toBeGreaterThan(original!.width)
  await editor(page).fill('fd 42')
  await shrink(page).click()
  await expect(panel).not.toHaveClass(/editor-expanded/)
  await expect(editor(page)).toHaveText('fd 42')
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(editor(page)).toContainText('My first turtle drawing')
  await page.getByRole('button', { name: 'Redo', exact: true }).click()
  await expect(editor(page)).toHaveText('fd 42')
  await expand(page).click()
  await editor(page).press('ArrowRight')
  await editor(page).press('Escape')
  await expect(expand(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(editor(page)).toHaveText('fd 42')
})

test('Escape dismisses autocomplete before shrinking the expanded editor', async ({ page }) => {
  await expand(page).click()
  await editor(page).fill('forw')
  await editor(page).press('Control+Space')
  await expect(page.locator('.cm-tooltip-autocomplete')).toBeVisible()
  await editor(page).press('Escape')
  await expect(page.locator('.cm-tooltip-autocomplete')).toHaveCount(0)
  await expect(shrink(page)).toBeVisible()
  await editor(page).press('Escape')
  await expect(expand(page)).toBeVisible()
})

test('Escape cancels renaming and dialogs without shrinking the expanded editor', async ({ page }) => {
  await expand(page).click()
  await page.getByRole('button', { name: 'Rename file', exact: true }).click()
  await page.getByLabel('File name', { exact: true }).fill('discarded')
  await page.getByLabel('File name', { exact: true }).press('Escape')
  await expect(page.getByRole('button', { name: 'Rename file', exact: true })).toHaveText('my-drawing.logo')
  await expect(shrink(page)).toBeVisible()
  await page.getByRole('button', { name: 'New', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(shrink(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(expand(page)).toBeVisible()
})

test('collapses on Run and keyboard execution while preserving Stop and output', async ({ page }) => {
  await page.getByLabel('Drawing speed').selectOption('1')
  await expand(page).click()
  await editor(page).fill('repeat 100 [fd 10 rt 12]')
  await page.getByRole('button', { name: 'Run code', exact: true }).click()
  await expect(expand(page)).toHaveAttribute('aria-expanded', 'false')
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(page.getByText('Taking a breather. Ready to try again?', { exact: true })).toBeVisible()
  await expand(page).click()
  await editor(page).fill('print 7')
  await editor(page).press('ControlOrMeta+Enter')
  await expect(expand(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByLabel('Program output', { exact: true })).toHaveText('7')
  await expect(editor(page)).toHaveText('print 7')
})

test('collapses on execution on mobile without losing code', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  for (const method of ['button', 'keyboard']) {
    await expand(page).click()
    await editor(page).fill('print 7')
    if (method === 'button') await page.getByRole('button', { name: 'Run code', exact: true }).click()
    else await editor(page).press('ControlOrMeta+Enter')
    await expect(expand(page)).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('.editor-panel')).not.toHaveClass(/editor-expanded/)
    await expect(editor(page)).toHaveText('print 7')
    await expect(page.getByLabel('Program output', { exact: true })).toHaveText('7')
  }
})

test('does not collapse when the keyboard shortcut is used with empty code', async ({ page }) => {
  await expand(page).click()
  await editor(page).fill('')
  await editor(page).press('ControlOrMeta+Enter')
  await expect(shrink(page)).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByLabel('Program output', { exact: true })).toHaveCount(0)
})

test('fits the viewport on desktop, tablet, and mobile with localized controls', async ({ page }) => {
  await page.getByLabel('Language', { exact: true }).selectOption('el')
  await page.getByRole('button', { name: 'Μεγέθυνση επεξεργαστή', exact: true }).click()
  const toggle = page.getByRole('button', { name: 'Σμίκρυνση επεξεργαστή', exact: true })
  for (const width of [1280, 800, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(toggle).toBeVisible()
    const inset = width <= 640 ? 10 : 20
    await expect.poll(async () => {
      const box = await page.locator('.editor-panel').boundingBox()
      return { x: box!.x, y: box!.y, width: box!.width, height: box!.height }
    }).toEqual({ x: inset, y: inset, width: width - inset * 2, height: 900 - inset * 2 })
    await expect(page.getByRole('button', { name: 'Αποθήκευση κώδικα', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Εκτέλεση κώδικα', exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
  }
  await toggle.click()
  await expect(page.getByRole('button', { name: 'Μεγέθυνση επεξεργαστή', exact: true })).toHaveAttribute('aria-expanded', 'false')
})
