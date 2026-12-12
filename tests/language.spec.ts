import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('switches language without losing code, title, drawing, or undo history and remembers the choice', async ({ page }) => {
  await page.goto('/')
  const editor = page.locator('.cm-content')
  await page.getByRole('button', { name: 'Rename file', exact: true }).click()
  await page.getByLabel('File name', { exact: true }).fill('My own title')
  await page.getByLabel('File name', { exact: true }).press('Enter')
  await editor.fill('fd 42')
  await page.getByLabel('Drawing speed').selectOption('3')
  await page.getByRole('button', { name: 'Run code', exact: true }).click()
  await expect(page.getByTestId('turtle-y')).toHaveText('42')

  await page.getByLabel('Language', { exact: true }).selectOption('el')
  await expect(page.locator('html')).toHaveAttribute('lang', 'el')
  await expect(page).toHaveTitle(/Φτιάξε/)
  await expect(page.getByLabel('Επεξεργαστής κώδικα Logo')).toHaveText('fd 42')
  await expect(page.getByRole('button', { name: 'Μετονομασία αρχείου', exact: true })).toHaveText('My own title.logo')
  await expect(page.getByTestId('turtle-y')).toHaveText('42')
  await expect(page.getByRole('button', { name: 'Εκτέλεση κώδικα', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: 'Αναίρεση', exact: true }).click()
  await expect(editor).toContainText('My first turtle drawing')
  await page.getByRole('button', { name: 'Επανάληψη ενέργειας', exact: true }).click()
  await expect(editor).toHaveText('fd 42')

  await page.reload()
  await expect(page.getByLabel('Γλώσσα', { exact: true })).toHaveValue('el')
  await expect(page.getByRole('button', { name: 'Μετονομασία αρχείου', exact: true })).toHaveText('My own title.logo')
  await expect(editor).toHaveText('fd 42')
  await page.getByLabel('Γλώσσα', { exact: true }).selectOption('en')
  await expect(page.getByRole('button', { name: 'Run code', exact: true })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await page.reload()
  await expect(page.getByLabel('Language', { exact: true })).toHaveValue('en')
})

test('localizes command search, examples, dialogs, and runtime errors', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Language', { exact: true }).selectOption('el')
  await page.getByLabel('Αναζήτηση εντολών').fill('μπροστα')
  await expect(page.locator('.command-card')).toHaveCount(1)
  await expect(page.locator('.command-description')).toContainText('μπροστά')
  await page.getByLabel('Κατηγορία εντολών').selectOption('Numbers')
  await expect(page.getByText('Δεν βρέθηκαν λέξεις της χελώνας')).toBeVisible()
  await page.getByRole('button', { name: 'Εμφάνιση όλων των εντολών' }).click()
  await expect(page.locator('.command-card')).toHaveCount(29)
  await page.getByRole('button', { name: 'Βιβλίο ιδεών', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Ένα αστέρι γεννιέται')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Λίγη βοήθεια', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Πες γεια στη χελώνα σου')
  await page.keyboard.press('Escape')
  await page.locator('.cm-content').fill('forwad 100')
  await page.getByRole('button', { name: 'Εκτέλεση κώδικα', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('δεν γνωρίζει ακόμα')
  await expect(page.getByRole('alert')).toContainText('εννοείς forward')
})

test('translates command syntax hints in the guide and autocomplete without changing code', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#command-forward code')).toHaveText('forward distance')
  await page.getByLabel('Language', { exact: true }).selectOption('el')
  await expect(page.locator('#command-forward code')).toHaveText('forward απόσταση')
  await expect(page.locator('#command-forward pre')).toHaveText('forward 100')
  await page.locator('.command-summary').filter({ hasText: /^left/ }).click()
  await expect(page.locator('#command-left code')).toHaveText('left μοίρες')

  const editor = page.locator('.cm-content')
  await editor.fill('forw')
  await editor.press('Control+Space')
  await expect(page.locator('.cm-completionDetail')).toHaveText('forward απόσταση')
  await page.locator('.cm-completionLabel').filter({ hasText: /^forward$/ }).click()
  await expect(editor).toHaveText('forward')

  await page.getByLabel('Γλώσσα', { exact: true }).selectOption('en')
  await expect(page.locator('#command-left code')).toHaveText('left degrees')
  await editor.fill('lef')
  await editor.press('Control+Space')
  await expect(page.locator('.cm-completionDetail')).toHaveText('left degrees')
})

test('remains usable when language storage is blocked or contains an unsupported value', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('turtle-trail-language', 'fr')
    Storage.prototype.setItem = () => { throw new DOMException('Blocked', 'SecurityError') }
  })
  await page.goto('/')
  await expect(page.getByLabel('Language', { exact: true })).toHaveValue('en')
  await page.getByLabel('Language', { exact: true }).selectOption('el')
  await expect(page.getByRole('button', { name: 'Εκτέλεση κώδικα', exact: true })).toBeVisible()
})

test('keeps Greek layouts and controls accessible on desktop and mobile', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Toggle edge distances' }).click()
  await page.getByLabel('Language', { exact: true }).selectOption('el')
  await expect(page.getByRole('button', { name: 'Εναλλαγή αποστάσεων από τις άκρες' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.edge-distances text')).toHaveText([
    ...Array(4).fill('320 βήματα'), ...Array(4).fill('453 βήματα'),
  ])
  await expect(page.locator('.edge-distances')).toHaveAttribute('aria-label',
    'Αποστάσεις από τις άκρες και τις γωνίες του καμβά σε βήματα: πάνω 320, δεξιά 320, κάτω 320, αριστερά 320, πάνω αριστερά 453, πάνω δεξιά 453, κάτω δεξιά 453, κάτω αριστερά 453.')
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(page.getByLabel('Γλώσσα', { exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
  }
  for (const name of ['Ο κώδικάς σου', 'Καμβάς', 'Εντολές']) {
    await page.getByRole('button', { name, exact: true }).click()
    if (name === 'Καμβάς') {
      await expect(page.getByRole('button', { name: 'Εναλλαγή αποστάσεων από τις άκρες' })).toBeVisible()
      await expect(page.locator('.edge-distances')).toBeVisible()
    }
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
    expect(results.violations.map(({ id, nodes }) => ({ id, elements: nodes.map(node => node.target) }))).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
  }
})
