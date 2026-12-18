import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

async function pointAt(page: Page, x: number, y: number) {
  const stage = page.getByTestId('stage')
  const bounds = (await stage.boundingBox())!
  await stage.hover({ position: { x: x / 640 * bounds.width, y: y / 640 * bounds.height } })
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('shows the shortest turn in either direction, but no angle straight ahead or at the turtle', async ({ page }) => {
  const preview = page.locator('.dot-distance')
  for (const [x, y, label] of [
    [400, 320, '90° right'],
    [240, 320, '90° left'],
    [240, 240, '45° left'],
    [400, 400, '135° right'],
    [240, 400, '135° left'],
    [320, 400, '180° right'],
  ] as const) {
    await pointAt(page, x, y)
    await expect(preview.locator('.dot-turn')).toHaveText(label)
  }
  await pointAt(page, 320, 240)
  await expect(preview.locator('text')).toHaveText('80 steps')
  await expect(preview).toHaveAccessibleName('Distance to selected dot: 80 steps.')
  await pointAt(page, 320, 320)
  await expect(preview.locator('text')).toHaveText('0 steps')
})

test('updates the turn without pointer movement and handles headings across north', async ({ page }) => {
  await page.getByLabel('Drawing speed').selectOption('3')
  const editor = page.getByRole('textbox', { name: 'Logo code editor' })
  const preview = page.locator('.dot-distance')
  for (const [heading, label] of [[350, '10° right'], [10, '10° left'], [0, null], [180, '180° right']] as const) {
    await editor.fill(`setheading ${heading}`)
    await editor.focus()
    await pointAt(page, 320, 240)
    await page.keyboard.press('ControlOrMeta+Enter')
    await expect(page.locator('.canvas-coordinates')).toContainText(`${heading}°`)
    if (label) await expect(preview.locator('.dot-turn')).toHaveText(label)
    else await expect(preview.locator('.dot-turn')).toHaveCount(0)
    await expect(preview.locator('text').first()).toHaveText('80 steps')
  }
})

test('measures hovered dots by default and disables previews with the grid', async ({ page }) => {
  const preview = page.locator('.dot-distance')
  const grid = page.getByRole('button', { name: 'Toggle canvas grid' })
  await expect(grid).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Toggle edge distances' })).toHaveCount(0)
  await expect(page.locator('.edge-distances')).toHaveCount(0)
  await expect(preview).toHaveCount(0)
  const picture = await page.locator('canvas').evaluate(canvas => canvas.toDataURL())
  await pointAt(page, 380, 240)
  await expect(preview).toHaveAccessibleName('Distance to selected dot: 100 steps. Turn right 36.9 degrees.')
  await expect(preview.locator('text')).toHaveText(['100 steps', '36.9° right'])
  await expect(preview.locator('line')).toHaveAttribute('x1', '320')
  await expect(preview.locator('line')).toHaveAttribute('y1', '320')
  await expect(preview.locator('line')).toHaveAttribute('x2', '380')
  await expect(preview.locator('line')).toHaveAttribute('y2', '240')
  expect(await page.locator('canvas').evaluate(canvas => canvas.toDataURL())).toBe(picture)

  await pointAt(page, 340, 300)
  await expect(preview.locator('text')).toHaveText(['28 steps', '45° right'])
  await pointAt(page, 330, 310)
  await expect(preview).toHaveCount(0)
  await pointAt(page, 320, 320)
  await expect(preview.locator('text')).toHaveText('0 steps')
  await page.getByRole('heading', { name: 'Your canvas' }).hover()
  await expect(preview).toHaveCount(0)

  await pointAt(page, 380, 240)
  await grid.focus()
  await page.keyboard.press('Space')
  await expect(preview).toHaveCount(0)
  await page.keyboard.press('Space')
  await expect(preview).toHaveCount(0)
  await pointAt(page, 400, 240)
  await expect(preview).toBeVisible()
  await grid.focus()
  await page.keyboard.press('Space')
  await expect(preview).toHaveCount(0)
  await pointAt(page, 380, 240)
  await expect(preview).toHaveCount(0)
  await page.keyboard.press('Space')
  await expect(preview).toHaveCount(0)
  await pointAt(page, 400, 240)
  await expect(preview).toBeVisible()
})

test('updates the distance from the current turtle position without moving the pointer', async ({ page }) => {
  await page.getByLabel('Drawing speed').selectOption('3')
  const editor = page.getByRole('textbox', { name: 'Logo code editor' })
  await editor.fill('pu setxy 60 80 ht')
  await editor.focus()
  await pointAt(page, 440, 160)
  const preview = page.locator('.dot-distance')
  await expect(preview.locator('text')).toHaveText(['200 steps', '36.9° right'])
  await page.keyboard.press('ControlOrMeta+Enter')
  await expect(page.getByTestId('turtle-x')).toHaveText('60')
  await expect(page.getByTestId('turtle-y')).toHaveText('80')
  await expect(preview.locator('text')).toHaveText(['100 steps', '36.9° right'])
  await expect(preview.locator('line')).toHaveAttribute('x1', '380')
  await expect(preview.locator('line')).toHaveAttribute('y1', '240')
  await pointAt(page, 380, 240)
  await expect(preview.locator('text')).toHaveText('0 steps')

  await page.getByRole('button', { name: 'Reset', exact: true }).click()
  await pointAt(page, 380, 240)
  await expect(preview.locator('text')).toHaveText(['100 steps', '36.9° right'])
})

test('measures dots on expanded and mobile canvases with Greek labels kept inside the boundary', async ({ page }) => {
  await page.getByRole('button', { name: 'Expand canvas' }).click()
  await pointAt(page, 380, 240)
  const preview = page.locator('.dot-distance')
  await expect(preview.locator('text')).toHaveText(['100 steps', '36.9° right'])
  await page.keyboard.press('Escape')
  await page.getByLabel('Language', { exact: true }).selectOption('el')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Καμβάς', exact: true }).click()
  await pointAt(page, 380, 240)
  await expect(preview).toHaveAccessibleName('Απόσταση από την επιλεγμένη τελεία: 100 βήματα. Στρίψε δεξιά 36.9 μοίρες.')
  await expect(preview.locator('text')).toHaveText(['100 βήματα', '36.9° δεξιά'])

  for (const [x, y] of [[1, 1], [639, 1], [639, 639], [1, 639]]) {
    await pointAt(page, x, y)
    await expect(preview.locator('text').first()).toHaveText('453 βήματα')
    await expect(preview.locator('.dot-turn')).toHaveText(`${y === 1 ? 45 : 135}° ${x === 1 ? 'αριστερά' : 'δεξιά'}`)
    const stage = (await page.getByTestId('stage').boundingBox())!
    const label = (await preview.locator('rect').boundingBox())!
    expect(label.x).toBeGreaterThan(stage.x)
    expect(label.y).toBeGreaterThan(stage.y)
    expect(label.x + label.width).toBeLessThan(stage.x + stage.width)
    expect(label.y + label.height).toBeLessThan(stage.y + stage.height)
    for (const text of await preview.locator('text').all()) {
      const bounds = (await text.boundingBox())!
      expect(bounds.x).toBeGreaterThan(label.x)
      expect(bounds.x + bounds.width).toBeLessThan(label.x + label.width)
    }
  }
})
