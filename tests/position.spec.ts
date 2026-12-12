import { expect, test } from '@playwright/test'

for (const locale of ['en', 'el']) {
  test(`documents, autocompletes, and runs position queries in ${locale}`, async ({ page }) => {
    await page.goto('/')
    await page.getByLabel('Language', { exact: true }).selectOption(locale)
    const labels = locale === 'en' ? {
      editor: 'Logo code editor', search: 'Search commands', category: 'Command category',
      insert: 'Insert example', run: 'Run code', speed: 'Drawing speed', output: 'Program output',
    } : {
      editor: 'Επεξεργαστής κώδικα Logo', search: 'Αναζήτηση εντολών', category: 'Κατηγορία εντολών',
      insert: 'Προσθήκη παραδείγματος', run: 'Εκτέλεση κώδικα', speed: 'Ταχύτητα σχεδίασης', output: 'Έξοδος προγράμματος',
    }
    const editor = page.getByRole('textbox', { name: labels.editor })
    await page.getByLabel(labels.speed).selectOption('3')
    await page.getByLabel(labels.category).selectOption('Movement')
    for (const [name, result] of [['pos', '80 60'], ['xcor', '80'], ['ycor', '60']]) {
      await page.getByRole('searchbox', { name: labels.search }).fill(name)
      await page.getByRole('button', { name, exact: true }).click()
      const detail = page.locator(`#command-${name}`)
      await expect(detail.locator('code')).toHaveText(name)
      await expect(page.locator('.command-card.expanded .command-description'))
        .toContainText(locale === 'en' ? 'current' : 'τρέχουσα')
      await editor.fill('')
      await detail.getByRole('button', { name: labels.insert }).click()
      await expect(editor).toContainText(`print ${name}`)
      await page.getByRole('button', { name: labels.run, exact: true }).click()
      await expect(page.getByLabel(labels.output, { exact: true })).toHaveText(result)
      await expect(page.getByTestId('turtle-x')).toHaveText('80')
      await expect(page.getByTestId('turtle-y')).toHaveText('60')

      await editor.fill(`print ${name.slice(0, 2)}`)
      await editor.press('Control+Space')
      const option = page.getByRole('option').filter({
        has: page.locator('.cm-completionLabel').filter({ hasText: new RegExp(`^${name}$`) }),
      })
      await expect(option.locator('.cm-completionDetail')).toHaveText(name)
      await expect(option.locator('.cm-completionIcon-custom')).toHaveCount(0)
      await option.click()
      await expect(editor).toHaveText(`print ${name}`)
      await page.getByRole('button', { name: labels.run, exact: true }).click()
      await expect(page.getByLabel(labels.output, { exact: true })).toHaveText(name === 'pos' ? '0 0' : '0')
      await expect(page.getByTestId('stage')).toHaveAttribute('data-segments', '0')
    }
  })
}
