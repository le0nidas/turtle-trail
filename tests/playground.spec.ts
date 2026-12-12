import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const codeEditor = (page: Page) => page.getByRole('textbox', { name: 'Logo code editor' })
const runButton = (page: Page) => page.getByRole('button', { name: 'Run code', exact: true })
const done = (page: Page) => page.getByText('Nicely done. What will you try next?', { exact: true })

async function setCode(page: Page, code: string) {
  await codeEditor(page).fill(code)
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(codeEditor(page)).toBeVisible()
})

test('documents, autocompletes, and runs sine and cosine commands', async ({ page }) => {
  const search = page.getByRole('searchbox', { name: 'Search commands' })
  await page.getByLabel('Command category').selectOption('Numbers')
  for (const [name, angle, example] of [['sin', '90', 'print sin 90'], ['cos', '0', 'print cos 0']]) {
    await search.fill(name)
    await page.getByRole('button', { name, exact: true }).click()
    const detail = page.locator(`#command-${name}`)
    await expect(detail.locator('code')).toHaveText(`${name} degrees`)
    await expect(page.locator('.command-card.expanded .command-description')).toContainText('degrees, not radians')
    await setCode(page, '')
    await detail.getByRole('button', { name: 'Insert example' }).click()
    await expect(codeEditor(page)).toContainText(example)
    await runButton(page).click()
    await expect(done(page)).toBeVisible()
    await expect(page.getByLabel('Program output')).toHaveText('1')

    await setCode(page, `print ${name.slice(0, 2)}`)
    await codeEditor(page).press('Control+Space')
    await page.locator('.cm-completionLabel').filter({ hasText: new RegExp(`^${name}$`) }).click()
    await codeEditor(page).press('End')
    await codeEditor(page).pressSequentially(` ${angle}`)
    await expect(codeEditor(page)).toHaveText(`print ${name} ${angle}`)
  }
})

test('autocompletes custom functions while typing and shows inline descriptions', async ({ page }) => {
  const definition = 'to my_func ; this is a custom func\nend\n'
  await setCode(page, definition)
  await codeEditor(page).press('ControlOrMeta+End')
  await codeEditor(page).pressSequentially('my')
  const option = page.getByRole('option').filter({ has: page.locator('.cm-completionLabel').filter({ hasText: /^my_func$/ }) })
  await expect(option).toBeVisible()
  const icon = option.locator('.cm-completionIcon-function.cm-completionIcon-custom')
  await expect(icon).toHaveCSS('color', 'rgb(255, 255, 255)')
  expect(await icon.evaluate(element => getComputedStyle(element, '::after').content)).toBe('"cf"')
  await expect(option.locator('.cm-completionDetail')).toHaveText('this is a custom func')
  await codeEditor(page).pressSequentially('_f')
  await expect(option).toBeVisible()
  await option.click()
  await expect(codeEditor(page).locator('.cm-line')).toHaveText([
    'to my_func ; this is a custom func', 'end', 'my_func',
  ])

  await setCode(page, 'to my_func ; Updated description\nend\nmy')
  await codeEditor(page).press('Control+Space')
  await expect(option.locator('.cm-completionDetail')).toHaveText('Updated description')
  await codeEditor(page).press('Escape')
  await setCode(page, 'my')
  await codeEditor(page).press('Control+Space')
  await expect(page.locator('.cm-completionLabel').filter({ hasText: /^my_func$/ })).toHaveCount(0)
})

test('marks Logo and custom functions with same-color lf and cf icons', async ({ page }) => {
  await setCode(page, 'to forward_custom ; A custom command\nend\nfo')
  await codeEditor(page).press('Control+Space')
  const custom = page.getByRole('option').filter({ has: page.locator('.cm-completionLabel').filter({ hasText: /^forward_custom$/ }) })
  const builtin = page.getByRole('option').filter({ has: page.locator('.cm-completionLabel').filter({ hasText: /^forward$/ }) })
  const customIcon = custom.locator('.cm-completionIcon-function.cm-completionIcon-custom')
  const builtinIcon = builtin.locator('.cm-completionIcon-function')
  await expect(customIcon).toBeVisible()
  await expect(builtinIcon).toBeVisible()
  expect(await customIcon.evaluate(element => getComputedStyle(element, '::after').content)).toBe('"cf"')
  expect(await builtinIcon.evaluate(element => getComputedStyle(element, '::after').content)).toBe('"lf"')
  const color = await builtinIcon.evaluate(element => getComputedStyle(element).color)
  await expect(customIcon).toHaveCSS('color', color)
  await expect(builtin.locator('.cm-completionIcon-custom')).toHaveCount(0)
})

test('documents, autocompletes, and runs for loops', async ({ page }) => {
  await page.getByLabel('Command category').selectOption('Loops')
  await page.getByRole('searchbox', { name: 'Search commands' }).fill('for')
  await expect(page.locator('.command-card')).toHaveCount(1)
  await page.getByRole('button', { name: 'for', exact: true }).click()
  const detail = page.locator('#command-for')
  await expect(detail.locator('code')).toHaveText('for [name start end step] [ instructions ]')
  await setCode(page, '')
  await detail.getByRole('button', { name: 'Insert example' }).click()
  await expect(codeEditor(page)).toContainText('for [size 10 100 10]')
  await page.getByLabel('Drawing speed').selectOption('3')
  await runButton(page).click()
  await expect(done(page)).toBeVisible()
  await expect(page.getByTestId('stage')).toHaveAttribute('data-segments', '10')

  await setCode(page, 'fo')
  await codeEditor(page).press('Control+Space')
  await page.locator('.cm-completionLabel').filter({ hasText: /^for$/ }).click()
  await expect(codeEditor(page)).toHaveText('for')
  await setCode(page, 'for [i 3 1] [print :i]')
  await runButton(page).click()
  await expect(done(page)).toBeVisible()
  await expect(page.getByLabel('Program output')).toHaveText('3\n2\n1')
})

test('shows a clear grid boundary and 20-step spacing with or without the ruler', async ({ page }) => {
  const stage = page.getByTestId('stage')
  const legend = page.getByText('20 steps between dots', { exact: true })
  const gridToggle = page.getByRole('button', { name: 'Toggle canvas grid' })
  const readGridPixels = () => stage.locator('canvas').evaluate(canvas => {
    const context = (canvas as HTMLCanvasElement).getContext('2d')!
    return [40, 80].map(x => [...context.getImageData(x, 40, 1, 1).data])
  })
  const expectBoundary = async () => {
    const border = await stage.evaluate(element => {
      const style = getComputedStyle(element, '::after')
      return { width: style.borderTopWidth, color: style.borderTopColor, pointerEvents: style.pointerEvents }
    })
    expect(border).toEqual({ width: '2px', color: 'rgb(123, 145, 130)', pointerEvents: 'none' })
  }
  await expect(legend).toBeVisible()
  await expectBoundary()
  expect(await readGridPixels()).toEqual([[123, 145, 130, 255], [123, 145, 130, 255]])
  await page.getByRole('button', { name: 'Toggle edge distances' }).click()
  await expect(legend).toBeVisible()
  await expectBoundary()
  expect(await readGridPixels()).toEqual([[123, 145, 130, 255], [123, 145, 130, 255]])
  await gridToggle.click()
  await expect(legend).toHaveCount(0)
  await expectBoundary()
  expect(await readGridPixels()).toEqual([[255, 255, 255, 255], [255, 255, 255, 255]])
  await expect(page.locator('.edge-distances')).toBeVisible()
  await gridToggle.click()
  await page.getByRole('button', { name: 'Expand canvas' }).click()
  await expect(legend).toBeVisible()
  await expectBoundary()
  await page.keyboard.press('Escape')
  await page.getByLabel('Language').selectOption('el')
  await expect(page.getByText('20 βήματα ανάμεσα στις τελείες', { exact: true })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Καμβάς', exact: true }).click()
  await expect(page.locator('.grid-scale')).toBeVisible()
  await expectBoundary()
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
})

test('toggles live edge and corner distances independently of the grid and resets them with the turtle', async ({ page }) => {
  const toggle = page.getByRole('button', { name: 'Toggle edge distances' })
  const overlay = page.locator('.edge-distances')
  const expectDistances = async (top: number, right: number, bottom: number, left: number) => {
    const topLeft = Math.round(Math.hypot(top, left))
    const topRight = Math.round(Math.hypot(top, right))
    const bottomRight = Math.round(Math.hypot(bottom, right))
    const bottomLeft = Math.round(Math.hypot(bottom, left))
    await expect(overlay).toHaveAttribute('aria-label',
      `Distance to canvas edges and corners in steps: top ${top}, right ${right}, bottom ${bottom}, left ${left}, top left ${topLeft}, top right ${topRight}, bottom right ${bottomRight}, bottom left ${bottomLeft}.`)
    for (const [edge, distance] of Object.entries({ top, right, bottom, left, topLeft, topRight, bottomRight, bottomLeft })) {
      await expect(overlay.locator(`[data-edge="${edge}"]`)).toHaveAttribute('data-distance', String(distance))
      await expect(overlay.locator(`[data-edge="${edge}"] text`)).toHaveText(`${distance} steps`)
    }
    const lines = overlay.locator('line')
    await expect(lines).toHaveCount(8)
    for (const [index, endX, endY] of [[4, 0, 0], [5, 640, 0], [6, 640, 640], [7, 0, 640]]) {
      await expect(lines.nth(index)).toHaveAttribute('x1', String(left))
      await expect(lines.nth(index)).toHaveAttribute('y1', String(top))
      await expect(lines.nth(index)).toHaveAttribute('x2', String(endX))
      await expect(lines.nth(index)).toHaveAttribute('y2', String(endY))
    }
    const positions = await overlay.locator('[data-edge] > g').evaluateAll(groups =>
      groups.map(group => {
        const matrix = (group as SVGGElement).transform.baseVal.getItem(0).matrix
        return { x: matrix.e, y: matrix.f }
      }))
    for (const [index, label] of positions.entries()) {
      expect(label.x).toBeGreaterThanOrEqual(65)
      expect(label.x).toBeLessThanOrEqual(575)
      expect(label.y).toBeGreaterThanOrEqual(20)
      expect(label.y).toBeLessThanOrEqual(620)
      for (const other of positions.slice(index + 1)) {
        expect(Math.abs(label.x - other.x) >= 128 || Math.abs(label.y - other.y) >= 40).toBe(true)
      }
    }
  }
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(overlay).toHaveCount(0)
  await toggle.focus()
  await page.keyboard.press('Space')
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expectDistances(320, 320, 320, 320)
  await expect(overlay.locator('line').first()).toHaveCSS('stroke-width', '1px')
  await expect(overlay.locator('line').first()).toHaveCSS('stroke-opacity', '0.35')
  await expect(overlay.locator('rect').first()).toHaveCSS('stroke-opacity', '0.35')
  await expect(overlay.locator('text').first()).toHaveCSS('fill-opacity', '0.35')
  await expect(overlay.locator('text').first()).toHaveCSS('font-weight', '400')
  await page.getByRole('button', { name: 'Toggle canvas grid' }).click()
  await expectDistances(320, 320, 320, 320)

  await page.getByLabel('Drawing speed').selectOption('1')
  await setCode(page, 'fd 110 rt 90 fd 80')
  await runButton(page).click()
  await expectDistances(210, 320, 430, 320)
  await expect(done(page)).toBeVisible()
  await expectDistances(210, 240, 430, 400)
  await page.getByRole('button', { name: 'Expand canvas' }).click()
  await expectDistances(210, 240, 430, 400)
  await page.keyboard.press('Escape')
  await toggle.click()
  await expect(overlay).toHaveCount(0)
  await expect(page.getByTestId('turtle-x')).toHaveText('80')
  await expect(page.getByTestId('stage')).toHaveAttribute('data-segments', '2')
  await toggle.click()
  await page.getByRole('button', { name: 'Reset', exact: true }).click()
  await expectDistances(320, 320, 320, 320)

  await page.getByLabel('Drawing speed').selectOption('3')
  await setCode(page, 'pu setxy -320 320')
  await runButton(page).click()
  await expect(done(page)).toBeVisible()
  await expectDistances(0, 640, 640, 0)
  await setCode(page, 'fd 350 rt 90 fd 350 ht')
  await runButton(page).click()
  await expect(done(page)).toBeVisible()
  await expectDistances(610, 610, 30, 30)
})

test('runs the starter square and renders actual colored pixels', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.getByLabel('Drawing speed').selectOption('3')
  await runButton(page).click()
  await expect(done(page)).toBeVisible()
  await expect(page.getByTestId('stage')).toHaveAttribute('data-segments', '4')
  await expect(page.getByTestId('turtle-x')).toHaveText('0')
  await expect(page.getByTestId('turtle-y')).toHaveText('0')
  const pixel = await page.locator('canvas').evaluate(canvas => {
    const context = (canvas as HTMLCanvasElement).getContext('2d')!
    return [...context.getImageData(640, 520, 1, 1).data]
  })
  expect(pixel).toEqual([46, 139, 87, 255])
  expect(errors).toEqual([])
  await expect(runButton(page)).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeDisabled()
})

test('searches aliases and descriptions and inserts examples without replacing code', async ({ page }) => {
  const search = page.getByRole('searchbox', { name: 'Search commands' })
  await search.fill('fd')
  await expect(page.locator('.command-card')).toHaveCount(1)
  await page.getByRole('button', { name: 'Insert example' }).click()
  await expect(codeEditor(page)).toContainText('forward 100')
  await expect(codeEditor(page)).toContainText('My first turtle drawing')
  await search.fill('clockwise')
  await expect(page.getByRole('button', { name: /right rt/ })).toBeVisible()
  await page.getByLabel('Command category').selectOption('Numbers')
  await expect(page.getByText('No turtle words found')).toBeVisible()
  await page.getByRole('button', { name: 'Show all commands' }).click()
  await expect(page.locator('.command-card')).toHaveCount(29)
})

test('reports errors gently and allows a corrected program to run', async ({ page }) => {
  await setCode(page, 'forwad 100')
  await runButton(page).click()
  await expect(page.getByRole('alert')).toContainText("doesn't know")
  await expect(page.getByRole('alert')).toContainText('Did you mean forward')
  await expect(codeEditor(page)).toHaveText('forwad 100')
  await setCode(page, 'fd 25')
  await page.getByLabel('Drawing speed').selectOption('3')
  await runButton(page).click()
  await expect(done(page)).toBeVisible()
  await expect(page.getByTestId('turtle-y')).toHaveText('25')
  await page.getByRole('button', { name: 'Reset', exact: true }).click()
  await expect(page.getByTestId('stage')).toHaveAttribute('data-segments', '0')
  await expect(codeEditor(page)).toHaveText('fd 25')
})

test('stops long programs and ignores all stale drawing messages', async ({ page }) => {
  await page.getByLabel('Drawing speed').selectOption('1')
  await setCode(page, 'repeat 100000 [fd 10 rt 12]')
  await runButton(page).click()
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(page.getByText('Taking a breather. Ready to try again?')).toBeVisible()
  await setCode(page, 'fd 22')
  await page.getByLabel('Drawing speed').selectOption('3')
  await runButton(page).click()
  await expect(done(page)).toBeVisible()
  await expect(page.getByTestId('stage')).toHaveAttribute('data-segments', '1')
  await expect(page.getByTestId('turtle-y')).toHaveText('22')
  await page.waitForTimeout(400)
  await expect(page.getByTestId('stage')).toHaveAttribute('data-segments', '1')
  await expect(page.getByTestId('turtle-y')).toHaveText('22')
})

test('bounds an empty runaway loop and keeps the page usable', async ({ page }) => {
  await setCode(page, 'repeat 100000000 []')
  await runButton(page).click()
  await expect(page.getByRole('alert')).toContainText('execution limit')
  await expect(runButton(page)).toBeEnabled()
  await page.getByRole('searchbox', { name: 'Search commands' }).fill('color')
  await expect(page.locator('.command-card').first()).toBeVisible()
})

test('saves code and title locally and restores after a reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Rename file', exact: true }).click()
  await page.getByLabel('File name', { exact: true }).fill('My colorful triangle')
  await page.getByLabel('File name', { exact: true }).press('Enter')
  await setCode(page, 'repeat 3 [fd 100 rt 120]')
  await expect(page.getByRole('status', { name: 'Saved on this device', exact: true })).toBeVisible()
  await page.reload()
  await expect(codeEditor(page)).toHaveText('repeat 3 [fd 100 rt 120]')
  await expect(page.getByRole('button', { name: 'Rename file', exact: true })).toHaveText('My colorful triangle.logo')
})

test('imports and exports Logo code without automatically running it', async ({ page }) => {
  await page.getByLabel('Logo file', { exact: true }).setInputFiles({
    name: 'my-star.logo', mimeType: 'text/plain',
    buffer: Buffer.from('repeat 5 [fd 150 rt 144]'),
  })
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(codeEditor(page)).toHaveText('repeat 5 [fd 150 rt 144]')
  await expect(page.getByRole('button', { name: 'Rename file', exact: true })).toHaveText('my-star.logo')
  await expect(page.getByTestId('stage')).toHaveAttribute('data-segments', '0')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save code', exact: true }).click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe('my-star.logo')
  const stream = await download.createReadStream()
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  expect(Buffer.concat(chunks).toString()).toBe('repeat 5 [fd 150 rt 144]')
})

test('downloads a valid PNG without the grid, turtle, or distance guides', async ({ page }) => {
  await page.getByRole('button', { name: 'Toggle edge distances' }).click()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save picture', exact: true }).click()
  const download = await downloading
  expect(download.suggestedFilename()).toMatch(/\.png$/)
  const stream = await download.createReadStream()
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  const image = Buffer.concat(chunks)
  expect([...image.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
  expect(image.readUInt32BE(16)).toBe(1280)
  expect(image.readUInt32BE(20)).toBe(1280)
  const hasOnlyWhitePixels = await page.evaluate(async bytes => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' }))
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const context = canvas.getContext('2d')!
    context.drawImage(bitmap, 0, 0)
    return context.getImageData(0, 0, canvas.width, canvas.height).data.every(value => value === 255)
  }, [...image])
  expect(hasOnlyWhitePixels).toBe(true)
})

test('keeps all examples in the header menu without the inspiration gallery', async ({ page }) => {
  for (const [locale, name] of [['en', 'Idea book'], ['el', 'Βιβλίο ιδεών']]) {
    await page.locator('.language-picker select').selectOption(locale)
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 })
      await expect(page.locator('.inspiration, .project-gallery, .encouragement')).toHaveCount(0)
      await expect(page.getByText(/A little nudge:|Μια μικρή ιδέα:/)).toHaveCount(0)
      await expect(page.locator('.playground-footnote')).toHaveText(locale === 'en'
        ? 'Just you, your turtle, and your ideas.' : 'Μόνο εσύ, η χελώνα σου και οι ιδέες σου.')
      await expect(page.locator('.playground-footnote')).toBeVisible()
      const menu = page.locator('.site-header').getByRole('button', { name, exact: true })
      await menu.click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await expect(page.locator('.example-option')).toHaveCount(6)
      await expect(page.locator('.example-art svg')).toHaveCount(6)
      await page.keyboard.press('Escape')
      await expect(menu).toBeFocused()
    }
  }
})

test('asks before replacing custom work and preserves undo history', async ({ page }) => {
  await setCode(page, 'fd 77')
  await page.getByRole('button', { name: 'Idea book', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: /A star is born/ }).click()
  await expect(page.getByRole('dialog')).toContainText('Start a new adventure?')
  await page.getByRole('button', { name: 'Keep editing', exact: true }).click()
  await expect(codeEditor(page)).toHaveText('fd 77')
  await page.getByRole('button', { name: 'Idea book', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: /A star is born/ }).click()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(codeEditor(page)).toContainText('right 144')
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(codeEditor(page)).toHaveText('fd 77')
})

test('keeps code usable when browser storage is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Storage disabled', 'SecurityError') }
  })
  await page.reload()
  await expect(page.getByRole('status', { name: 'Download to keep your work', exact: true })).toBeVisible()
  await setCode(page, 'fd 43')
  await page.getByLabel('Drawing speed').selectOption('3')
  await runButton(page).click()
  await expect(done(page)).toBeVisible()
  await expect(page.getByTestId('turtle-y')).toHaveText('43')
  await expect(codeEditor(page)).toHaveText('fd 43')
})

test('supports keyboard running, help focus, and escaping the editor', async ({ page }) => {
  await page.getByLabel('Drawing speed').selectOption('3')
  await setCode(page, 'fd 40')
  await codeEditor(page).press('ControlOrMeta+Enter')
  await expect(done(page)).toBeVisible()
  await codeEditor(page).focus()
  await codeEditor(page).press('Escape')
  await page.keyboard.press('Tab')
  await expect(codeEditor(page)).not.toBeFocused()
  const help = page.getByRole('button', { name: 'A little help' })
  await help.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(help).toBeFocused()
})

test('preserves drawing coordinates while resizing and expanding the canvas', async ({ page }) => {
  await setCode(page, 'fd 110 rt 90 fd 80')
  await page.getByLabel('Drawing speed').selectOption('3')
  await runButton(page).click()
  await expect(done(page)).toBeVisible()
  await page.setViewportSize({ width: 1024, height: 768 })
  await expect(page.getByTestId('stage')).toHaveAttribute('data-segments', '2')
  await expect(page.getByTestId('turtle-x')).toHaveText('80')
  await expect(page.getByTestId('turtle-y')).toHaveText('110')
  await page.getByRole('button', { name: 'Expand canvas' }).click()
  await expect(page.getByRole('button', { name: 'Shrink canvas' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Expand canvas' })).toBeVisible()
})

test('keeps all three areas available on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(codeEditor(page)).toBeVisible()
  await page.getByRole('button', { name: 'Commands', exact: true }).click()
  await page.getByRole('searchbox', { name: 'Search commands' }).fill('fd')
  await page.getByRole('button', { name: 'Insert example' }).click()
  await expect(codeEditor(page)).toBeVisible()
  await expect(codeEditor(page)).toContainText('forward 100')
  await page.getByRole('button', { name: 'Canvas', exact: true }).click()
  await expect(page.getByTestId('stage')).toBeVisible()
  const size = await page.getByTestId('stage').boundingBox()
  expect(size?.width).toBeGreaterThan(250)
  expect(Math.abs(size!.width - size!.height)).toBeLessThan(1)
  const overflows = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  expect(overflows).toBe(false)
})

test('honors reduced-motion preferences', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByLabel('Drawing speed').selectOption('1')
  await setCode(page, 'repeat 100 [fd 1 rt 5]')
  await runButton(page).click()
  await expect(done(page)).toBeVisible({ timeout: 5000 })
  await expect(page.getByTestId('stage')).toHaveAttribute('data-segments', '100')
})

test('makes no third-party requests while executing Logo', async ({ page }) => {
  const external: string[] = []
  page.on('request', request => {
    if (!request.url().startsWith('http://127.0.0.1:4178/') && !request.url().startsWith('data:')) external.push(request.url())
  })
  await page.reload()
  await page.getByLabel('Drawing speed').selectOption('3')
  await runButton(page).click()
  await expect(done(page)).toBeVisible()
  expect(external).toEqual([])
})

test('has no automatic WCAG A/AA accessibility violations', async ({ page }) => {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  expect(results.violations.map(({ id, nodes }) => ({ id, elements: nodes.map(node => node.target) }))).toEqual([])
})

test('keeps dialogs and narrow-screen areas accessible', async ({ page }) => {
  const check = async () => {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
    expect(results.violations.map(({ id, nodes }) => ({
      id, elements: nodes.map(node => ({ target: node.target, details: node.failureSummary })),
    }))).toEqual([])
  }
  for (const button of ['A little help', 'Idea book', 'A safe little space']) {
    const opener = page.getByRole('button', { name: button, exact: true })
    await opener.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await check()
    await page.keyboard.press('Escape')
    await expect(opener).toBeFocused()
  }
  await page.setViewportSize({ width: 390, height: 844 })
  for (const button of ['Your code', 'Canvas', 'Commands']) {
    await page.getByRole('button', { name: button, exact: true }).click()
    await check()
  }
})
