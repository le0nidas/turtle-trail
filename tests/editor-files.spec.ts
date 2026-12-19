import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const codeEditor = (page: Page) => page.getByRole('textbox', { name: 'Logo code editor' })
const renameButton = (page: Page) => page.getByRole('button', { name: 'Rename file', exact: true })
const fileName = (page: Page) => page.getByRole('textbox', { name: 'File name', exact: true })

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('keeps all file controls inside the editor without the project toolbar', async ({ page }) => {
  await expect(page.locator('.workspace-heading, .project-title, .project-actions')).toHaveCount(0)
  await expect(renameButton(page)).toHaveText('my-drawing.logo')
  await expect(fileName(page)).toHaveCount(0)
  await expect(page.locator('.editor-position').getByRole('button', { name: 'Save code', exact: true })).toBeVisible()
  await expect(page.locator('.editor-file-actions').getByRole('button', { name: 'New', exact: true })).toBeVisible()
  await expect(page.locator('.editor-file-actions').getByRole('button', { name: 'Open Logo file', exact: true })).toBeVisible()
  await expect(page.locator('.editor-file-actions').getByRole('button', { name: 'Idea book', exact: true })).toBeVisible()
  await expect(page.getByText('Make a little magic', { exact: true })).toHaveCount(0)
  await expect(page.locator('.editor-file-bar .save-indicator')).toHaveText('')
})

test('limits top navigation to pages and keeps playground tools in their own panels', async ({ page }) => {
  for (const locale of ['en', 'el']) {
    await page.locator('.language-picker select').selectOption(locale)
    const labels = locale === 'en'
      ? { pages: ['Playground', 'Exercises'], ideas: 'Idea book', libraries: 'Libraries' }
      : { pages: ['Εργαστήρι', 'Ασκήσεις'], ideas: 'Βιβλίο ιδεών', libraries: 'Βιβλιοθήκες' }
    const navigation = page.locator('.main-nav')
    await expect(navigation.getByRole('button')).toHaveText(labels.pages)
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 900 })
      await expect(page.locator('.editor-file-actions').getByRole('button', { name: labels.ideas, exact: true })).toBeVisible()
      const libraries = page.locator('.library-heading').getByRole('button', { name: labels.libraries, exact: true })
      await expect(libraries).toBeVisible()
      const row = await page.locator('.library-heading').boundingBox()
      const button = await libraries.boundingBox()
      expect(Math.abs(row!.x + row!.width - button!.x - button!.width)).toBeLessThan(1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
    }
    await navigation.getByRole('button', { name: labels.pages[1], exact: true }).click()
    await expect(navigation.getByRole('button')).toHaveText(labels.pages)
    await expect(page.getByRole('button', { name: labels.ideas, exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: labels.libraries, exact: true })).toHaveCount(0)
    await navigation.getByRole('button', { name: labels.pages[0], exact: true }).click()
    await expect(page.locator('.editor-file-actions').getByRole('button', { name: labels.ideas, exact: true })).toBeVisible()
  }
})

test('edits only the basename, preserves the suffix, and downloads using the new name', async ({ page }) => {
  await renameButton(page).click()
  await expect(fileName(page)).toBeFocused()
  await expect(fileName(page)).toHaveValue('my-drawing')
  await expect(page.locator('.file-name-edit .file-extension')).toHaveText('.logo')
  await fileName(page).fill('alphabet.logo')
  await fileName(page).press('Enter')
  await expect(renameButton(page)).toHaveText('alphabet.logo')
  await expect(renameButton(page)).toBeFocused()
  await expect(page.getByRole('status', { name: 'Saved on this device', exact: true })).toBeVisible()
  await page.reload()
  await expect(renameButton(page)).toHaveText('alphabet.logo')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save code', exact: true }).click()
  expect((await downloading).suggestedFilename()).toBe('alphabet.logo')
})

test('cancels filename edits with Escape and commits them on blur without changing code history', async ({ page }) => {
  await codeEditor(page).fill('fd 21')
  await renameButton(page).click()
  await fileName(page).fill('discarded')
  await fileName(page).press('Escape')
  await expect(renameButton(page)).toHaveText('my-drawing.logo')
  await expect(renameButton(page)).toBeFocused()
  await renameButton(page).click()
  await fileName(page).fill('new-name')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save code', exact: true }).click()
  expect((await downloading).suggestedFilename()).toBe('new-name.logo')
  await expect(renameButton(page)).toHaveText('new-name.logo')
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(codeEditor(page)).toContainText('My first turtle drawing')
})

test('shows icon-only saving and saved states beside the filename', async ({ page }) => {
  await expect(page.getByRole('status', { name: 'Saved on this device', exact: true })).toBeVisible()
  await codeEditor(page).fill('fd 23')
  const indicator = page.locator('.editor-file-bar .save-indicator')
  await expect(indicator).toHaveAttribute('aria-label', 'Saving your ideas…')
  await expect(indicator.locator('.saving-spinner')).toBeVisible()
  await expect(indicator).toHaveAttribute('aria-label', 'Saved on this device')
  await expect(indicator.locator('.lucide-check')).toBeVisible()
  await expect(indicator).toHaveText('')
})

test('confirms New without download offers, preserves work on cancel, and clears libraries on continue', async ({ page }) => {
  const downloads: string[] = []
  page.on('download', download => downloads.push(download.suggestedFilename()))
  await codeEditor(page).fill('fd 33')
  await page.getByLabel('Logo library files', { exact: true }).setInputFiles({
    name: 'helpers.logo', mimeType: 'text/plain', buffer: Buffer.from('to helper\nend'),
  })
  await expect(page.locator('.library-list li')).toHaveCount(1)
  await page.getByRole('button', { name: 'New', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Your current work will be lost if you continue.')
  await expect(page.getByRole('dialog').getByRole('button', { name: /download/i })).toHaveCount(0)
  await page.getByRole('button', { name: 'Keep editing', exact: true }).click()
  await expect(codeEditor(page)).toHaveText('fd 33')
  await expect(page.locator('.library-list li')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'New', exact: true })).toBeFocused()
  await page.getByRole('button', { name: 'New', exact: true }).click()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(codeEditor(page)).toContainText('What will your turtle make today?')
  await expect(renameButton(page)).toHaveText('my-drawing.logo')
  await expect(page.locator('.library-list li')).toHaveCount(0)
  expect(downloads).toEqual([])
})

test('confirms Open without downloading and preserves work when cancelled', async ({ page }) => {
  await codeEditor(page).fill('fd 44')
  const imported = { name: 'flower.logo', mimeType: 'text/plain', buffer: Buffer.from('fd 55') }
  for (const proceed of [false, true]) {
    const choosing = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Open Logo file', exact: true }).click()
    await (await choosing).setFiles(imported)
    await expect(page.getByRole('dialog')).toContainText('Your current work will be lost if you continue.')
    await expect(page.getByRole('dialog').getByRole('button', { name: /download/i })).toHaveCount(0)
    await page.getByRole('button', { name: proceed ? 'Continue' : 'Keep editing', exact: true }).click()
    await expect(codeEditor(page)).toHaveText(proceed ? 'fd 55' : 'fd 44')
  }
  await expect(renameButton(page)).toHaveText('flower.logo')
  await expect(page.getByTestId('turtle-y')).toHaveText('0')
})

test('keeps filename suffix and file actions available in narrow Greek layouts', async ({ page }) => {
  await page.getByLabel('Language', { exact: true }).selectOption('el')
  await page.getByRole('button', { name: 'Μετονομασία αρχείου', exact: true }).click()
  await page.getByLabel('Όνομα αρχείου', { exact: true }).fill('a'.repeat(80))
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    const suffix = page.locator('.file-name-edit .file-extension')
    await expect(suffix).toBeVisible()
    const fieldBox = await page.locator('.editor-file-bar').boundingBox()
    const suffixBox = await suffix.boundingBox()
    expect(suffixBox!.x + suffixBox!.width).toBeLessThanOrEqual(fieldBox!.x + fieldBox!.width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
    await expect(page.getByRole('button', { name: 'Νέο', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Άνοιγμα αρχείου Logo', exact: true })).toBeVisible()
    await expect(page.locator('.editor-file-actions').getByRole('button', { name: 'Βιβλίο ιδεών', exact: true })).toBeVisible()
    await expect(page.locator('.editor-position').getByRole('button', { name: 'Αποθήκευση κώδικα', exact: true })).toBeVisible()
  }
})
