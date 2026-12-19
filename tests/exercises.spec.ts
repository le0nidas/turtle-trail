import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { starterExercises } from '../src/exercises/catalog'
import { EXERCISE_STORAGE_KEY } from '../src/exercises/storage'
import { exerciseSolutions } from './fixtures/exercise-solutions'

const editor = (page: Page) => page.getByRole('textbox', { name: 'Logo code editor' })
const cell = (page: Page, col: number, row: number) => page.locator(`[data-cell="${col}-${row}"]`)
async function exercises(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Exercises', exact: true }).click()
}
async function solve(page: Page, code: string) {
  await editor(page).fill(code)
  await page.getByLabel('Drawing speed').selectOption('3')
  await page.getByRole('button', { name: 'Run code', exact: true }).click()
}
async function keyboardPlace(page: Page, col: number, row: number) {
  await cell(page, col, row).focus()
  await page.keyboard.press('Enter')
}

test('solves all introductory exercises and distinguishes incomplete programs', async ({ page }) => {
  await exercises(page)
  await expect(page.locator('.exercise-card')).toHaveCount(exerciseSolutions.length)
  for (let index = 0; index < exerciseSolutions.length; index++) {
    await page.locator('.exercise-card').nth(index).click()
    await expect(page.getByRole('button', { name: 'Toggle drawing preview' })).toHaveCount(0)
    await solve(page, exerciseSolutions[index][1])
    await expect(page.locator('.exercise-outcome')).toContainText('Flag reached! Exercise complete.')
    await page.getByRole('button', { name: 'Reset', exact: true }).click()
    await expect(page.getByTestId('stage')).toHaveAttribute('data-segments', '0')
    await expect(page.locator('.exercise-outcome')).not.toHaveClass(/is-success/)
    await page.getByRole('button', { name: 'All exercises', exact: true }).click()
  }
  await page.locator('.exercise-card').first().click()
  await solve(page, 'fd 80')
  await expect(page.locator('.exercise-outcome')).toContainText('Not at the flag yet')
})

for (const locale of ['en', 'el']) for (const view of ['list', 'builder', 'solver']) {
  test(`keeps the ${view} accessible in ${locale} on a narrow screen`, async ({ page }) => {
    await exercises(page)
    if (view === 'builder') await page.getByRole('button', { name: 'Create exercise', exact: true }).click()
    if (view === 'solver') await page.locator('.exercise-card').first().click()
    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByLabel('Language').selectOption(locale)
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
    expect(results.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(node => ({ target: node.target, details: node.failureSummary })) }))).toEqual([])
  })
}

test('blocks wall, obstacle and boundary crossings including pen-up movement', async ({ page }) => {
  await exercises(page)
  const board = {
    ...starterExercises[0], id: 'collision-fixture', title: 'Collision fixture',
    start: { col: 4, row: 11 }, finish: { col: 8, row: 8 },
    obstacles: [{ col: 4, row: 9 }],
    walls: [{ col: 6, row: 11, orientation: 'vertical' }],
  }
  await page.getByLabel('Exercise JSON file', { exact: true }).setInputFiles({
    name: 'collision.exercise.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(board)),
  })
  await page.getByRole('button', { name: 'Test exercise', exact: true }).click()
  await solve(page, 'pu rt 90 fd 160')
  await expect(page.getByRole('alert')).toContainText('A wall is blocking the turtle.')
  await expect(page.getByTestId('turtle-y')).toHaveText('-140')
  await solve(page, 'pu bk 1000')
  await expect(page.getByRole('alert')).toContainText('edge of the exercise')
  await solve(page, 'pu fd 160')
  await expect(page.getByRole('alert')).toContainText('An obstacle is blocking the turtle.')
  await expect(page.getByTestId('turtle-x')).toHaveText('-140')
  await expect(page.getByTestId('stage')).toHaveAttribute('data-segments', '0')
})

test('creates, tests, saves and restores a board without losing authoring history', async ({ page }) => {
  await exercises(page)
  await page.getByRole('button', { name: 'Create exercise', exact: true }).click()
  await page.getByLabel('Exercise title', { exact: true }).fill('My first maze')
  await page.getByLabel('Instructions', { exact: true }).fill('Move two cells to the flag.')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await keyboardPlace(page, 3, 10)
  await page.getByRole('button', { name: 'Finish', exact: true }).click()
  await keyboardPlace(page, 3, 8)
  await page.getByRole('button', { name: 'Obstacle', exact: true }).click()
  await cell(page, 6, 6).click()
  await expect(page.getByTestId('obstacle-6-6')).toBeVisible()
  await page.getByRole('button', { name: 'Undo board change', exact: true }).click()
  await expect(page.getByTestId('obstacle-6-6')).toHaveCount(0)
  await page.getByRole('button', { name: 'Redo board change', exact: true }).click()
  await page.getByRole('button', { name: 'Horizontal wall', exact: true }).click()
  await page.getByLabel('Wall edge', { exact: true }).selectOption('bottom')
  await keyboardPlace(page, 6, 7)
  await expect(page.getByTestId('wall-horizontal:6:8')).toHaveCount(1)
  await page.getByRole('button', { name: 'Vertical wall', exact: true }).click()
  await page.getByLabel('Wall edge', { exact: true }).selectOption('right')
  await keyboardPlace(page, 7, 7)
  await expect(page.getByTestId('wall-vertical:8:7')).toHaveCount(1)
  await page.getByRole('button', { name: 'Test exercise', exact: true }).click()
  await solve(page, 'fd 80')
  await expect(page.locator('.exercise-outcome')).toContainText('Flag reached!')
  await page.getByRole('button', { name: 'Back to editing', exact: true }).click()
  await expect(page.getByTestId('obstacle-6-6')).toBeVisible()
  await page.getByRole('button', { name: 'Undo board change', exact: true }).click()
  await expect(page.getByTestId('wall-vertical:8:7')).toHaveCount(0)
  await page.getByRole('button', { name: 'Save exercise', exact: true }).click()
  await expect(page.locator('.exercise-save-status')).toContainText('saved on this device')
  await page.reload()
  await page.getByRole('button', { name: 'Exercises', exact: true }).click()
  await expect(page.locator('.custom-exercise')).toContainText('My first maze')
  await page.getByRole('button', { name: 'Continue editing', exact: true }).click()
  await expect(page.getByLabel('Exercise title', { exact: true })).toHaveValue('My first maze')
  await expect(page.getByTestId('wall-horizontal:6:8')).toHaveCount(1)
  await expect(page.getByTestId('wall-horizontal:6:8')).toHaveCSS('stroke-width', '7px')
  await page.getByRole('button', { name: 'Test exercise', exact: true }).click()
  await expect(editor(page)).toHaveText('fd 80')
})

test('places and erases pieces with pointer and keyboard without overlapping markers', async ({ page }) => {
  await exercises(page)
  await page.getByRole('button', { name: 'Create exercise', exact: true }).click()
  await cell(page, 0, 0).focus()
  await page.keyboard.press('ArrowRight')
  await expect(cell(page, 1, 0)).toBeFocused()
  await page.keyboard.press('Space')
  await expect(page.getByTestId('obstacle-1-0')).toBeVisible()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await keyboardPlace(page, 1, 0)
  await expect(page.locator('.builder-notice')).toContainText('No change.')
  await page.getByRole('button', { name: 'Erase', exact: true }).click()
  await keyboardPlace(page, 1, 0)
  await expect(page.getByTestId('obstacle-1-0')).toHaveCount(0)
  await page.getByRole('button', { name: 'Horizontal wall', exact: true }).click()
  await cell(page, 5, 5).click({ position: { x: 8, y: 1 } })
  await expect(page.getByTestId('wall-horizontal:5:5')).toHaveCount(1)
  await page.getByRole('button', { name: 'Erase', exact: true }).click()
  await page.getByLabel('Wall edge', { exact: true }).selectOption('top')
  await keyboardPlace(page, 5, 5)
  await expect(page.getByTestId('wall-horizontal:5:5')).toHaveCount(0)
})

test('round trips JSON, confirms draft replacement and rejects malformed imports', async ({ page }) => {
  await exercises(page)
  await page.getByRole('button', { name: 'Create exercise', exact: true }).click()
  await page.getByLabel('Exercise title', { exact: true }).fill('Portable maze')
  await cell(page, 5, 5).click()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export exercise', exact: true }).click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe('Portable maze.exercise.json')
  const stream = await download.createReadStream()
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  const buffer = Buffer.concat(chunks)
  expect(JSON.parse(buffer.toString()).obstacles).toEqual([{ col: 5, row: 5 }])
  const input = page.getByLabel('Exercise JSON file', { exact: true })
  for (const invalid of ['{}', JSON.stringify({ ...starterExercises[0], obstacles: [starterExercises[0].start] }), ' '.repeat(100_001)]) {
    await input.setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from(invalid) })
    await expect(page.getByRole('alert')).toContainText('invalid or too large')
    await expect(page.getByLabel('Exercise title', { exact: true })).toHaveValue('Portable maze')
  }
  await input.setInputFiles({ name: 'maze.json', mimeType: 'application/json', buffer })
  await expect(page.getByRole('dialog')).toContainText('Replace your exercise draft?')
  await page.getByRole('button', { name: 'Keep editing', exact: true }).click()
  await input.setInputFiles({ name: 'maze.json', mimeType: 'application/json', buffer })
  await page.getByRole('button', { name: 'Replace draft', exact: true }).click()
  await expect(page.getByTestId('obstacle-5-5')).toBeVisible()
  await expect(page.getByLabel('Exercise title', { exact: true })).toHaveValue('Portable maze')
})

test('preserves playground code and libraries across exercise solving and reload', async ({ page }) => {
  await page.goto('/')
  await editor(page).fill('square 23')
  await page.getByLabel('Logo library files', { exact: true }).setInputFiles({
    name: 'shapes.logo', mimeType: 'text/plain', buffer: Buffer.from('to square :size\nrepeat 4 [fd :size rt 90]\nend'),
  })
  await expect(page.locator('.library-list')).toContainText('shapes.logo')
  await page.getByRole('button', { name: 'Exercises', exact: true }).click()
  await page.locator('.exercise-card').first().click()
  await solve(page, 'fd 160')
  await expect(page.locator('.exercise-outcome')).toContainText('Flag reached!')
  await page.getByRole('button', { name: 'Playground', exact: true }).click()
  await expect(editor(page)).toHaveText('square 23')
  await expect(page.locator('.library-list')).toContainText('shapes.logo')
  await page.reload()
  await expect(editor(page)).toHaveText('square 23')
  await page.getByRole('button', { name: 'Exercises', exact: true }).click()
  await page.locator('.exercise-card').first().click()
  await expect(editor(page)).toHaveText('fd 160')
})

test('retains a valid saved draft while the title is empty and warns when storage is unavailable', async ({ page }) => {
  await exercises(page)
  await page.getByRole('button', { name: 'Create exercise', exact: true }).click()
  await page.getByLabel('Exercise title', { exact: true }).fill('')
  await expect(page.getByRole('button', { name: 'Save exercise', exact: true })).toBeDisabled()
  await expect(page.locator('.exercise-save-status')).toContainText('saved on this device')
  await page.reload()
  await page.getByRole('button', { name: 'Exercises', exact: true }).click()
  await page.getByRole('button', { name: 'Continue editing', exact: true }).click()
  await expect(page.getByLabel('Exercise title', { exact: true })).not.toHaveValue('')
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('Blocked', 'SecurityError') } })
  await page.getByLabel('Exercise title', { exact: true }).fill('Still usable')
  await expect(page.locator('.exercise-save-status')).toContainText('Browser storage is unavailable')
  await expect(page.getByRole('button', { name: 'Export exercise', exact: true })).toBeEnabled()
})

for (const relatedDraft of [true, false]) {
  test(`deletes a saved exercise and solution while preserving other work (related draft: ${relatedDraft})`, async ({ page }) => {
    await page.goto('/')
    const target = { ...starterExercises[0], id: 'custom-target', title: 'Delete this maze' }
    const other = { ...starterExercises[1], id: 'custom-other', title: 'Keep this maze' }
    const initial = {
      version: 1, exercises: [target, other], draft: relatedDraft ? target : other,
      attempts: { [target.id]: 'fd 160', [other.id]: 'bk 120' },
    }
    await page.evaluate(({ key, initial }) => localStorage.setItem(key, JSON.stringify(initial)), { key: EXERCISE_STORAGE_KEY, initial })
    await page.getByRole('button', { name: 'Exercises', exact: true }).click()
    const card = page.locator('.custom-exercise').filter({ hasText: target.title })
    await card.getByRole('button', { name: 'Delete exercise', exact: true }).click()
    await expect(page.getByRole('dialog')).toContainText(target.title)
    await page.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(card).toBeVisible()
    await card.getByRole('button', { name: 'Delete exercise', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Delete exercise', exact: true }).click()
    await expect(card).toHaveCount(0)
    await expect(page.locator('.exercise-card')).toHaveCount(starterExercises.length)
    await page.reload()
    await page.getByRole('button', { name: 'Exercises', exact: true }).click()
    await expect(page.locator('.custom-exercise')).toHaveCount(1)
    await expect(page.locator('.custom-exercise')).toContainText(other.title)
    await expect(page.locator('.draft-banner')).toHaveCount(relatedDraft ? 0 : 1)
    const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), EXERCISE_STORAGE_KEY)
    expect(stored.exercises).toEqual([other])
    expect(stored.draft).toEqual(relatedDraft ? null : other)
    expect(stored.attempts).toEqual({ [other.id]: 'bk 120' })
  })
}

for (const view of ['list', 'builder']) for (const saved of [true, false]) {
  test(`deletes a draft from the ${view} without deleting saved exercises (saved: ${saved})`, async ({ page }) => {
    await page.goto('/')
    const draft = { ...starterExercises[0], id: 'draft-target', title: 'Draft to delete' }
    const other = { ...starterExercises[1], id: 'custom-other', title: 'Keep this maze' }
    const initial = {
      version: 1, exercises: saved ? [draft, other] : [other], draft,
      attempts: { [draft.id]: 'fd 160', [other.id]: 'bk 120' },
    }
    await page.evaluate(({ key, initial }) => localStorage.setItem(key, JSON.stringify(initial)), { key: EXERCISE_STORAGE_KEY, initial })
    await page.getByRole('button', { name: 'Exercises', exact: true }).click()
    if (view === 'builder') await page.getByRole('button', { name: 'Continue editing', exact: true }).click()
    await page.getByRole('button', { name: 'Delete draft', exact: true }).click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Delete draft', exact: true })).toBeFocused()
    await page.getByRole('button', { name: 'Delete draft', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Delete draft', exact: true }).click()
    await expect(page.locator('.draft-banner')).toHaveCount(0)
    await page.reload()
    await page.getByRole('button', { name: 'Exercises', exact: true }).click()
    await expect(page.locator('.draft-banner')).toHaveCount(0)
    await expect(page.locator('.custom-exercise')).toHaveCount(initial.exercises.length)
    const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), EXERCISE_STORAGE_KEY)
    expect(stored.draft).toBeNull()
    expect(stored.exercises).toEqual(initial.exercises)
    expect(stored.attempts).toEqual(saved ? initial.attempts : { [other.id]: 'bk 120' })
  })
}

test('switches builder language after resizing without losing the draft', async ({ page }) => {
  await exercises(page)
  await page.getByRole('button', { name: 'Create exercise', exact: true }).click()
  await page.getByLabel('Exercise title', { exact: true }).fill('Language-safe maze')
  await cell(page, 5, 5).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByLabel('Language').selectOption('el')
  await expect(page.getByRole('heading', { name: 'Σχεδίασε μια άσκηση' })).toBeVisible()
  await expect(page.getByLabel('Τίτλος άσκησης', { exact: true })).toHaveValue('Language-safe maze')
  await expect(page.getByTestId('obstacle-5-5')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Εξαγωγή άσκησης', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Επιστροφή στο εργαστήρι', exact: true })).toHaveCount(0)
})
