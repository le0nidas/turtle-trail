import { describe, expect, it, vi } from 'vitest'
import { initialScene, STAGE_SIZE } from './protocol'
import { renderImage, renderScene } from './render'

function drawingCanvas(width = STAGE_SIZE * 2) {
  const context = {
    setTransform: vi.fn(), fillRect: vi.fn(), translate: vi.fn(), scale: vi.fn(),
    save: vi.fn(), restore: vi.fn(), beginPath: vi.fn(), moveTo: vi.fn(),
    bezierCurveTo: vi.fn(), closePath: vi.fn(), fill: vi.fn(),
    arc: vi.fn(), lineTo: vi.fn(), stroke: vi.fn(),
    fillText: vi.fn(), measureText: vi.fn((text: string) => ({ width: text.length * 6 })),
    fillStyle: '', font: '', textAlign: '', textBaseline: '',
  }
  const canvas = { width, getContext: vi.fn(() => context) } as unknown as HTMLCanvasElement
  return { canvas, context }
}

describe('grid axes', () => {
  it('can hide axes without hiding grid dots', () => {
    const { canvas, context } = drawingCanvas()
    expect(renderScene(canvas, initialScene(), true, false)).toBe(true)
    expect(context.arc).toHaveBeenCalled()
    expect(context.stroke).not.toHaveBeenCalled()
  })

  it('keeps axes visible by default when the grid is enabled', () => {
    const { canvas, context } = drawingCanvas()
    expect(renderScene(canvas, initialScene(), true)).toBe(true)
    expect(context.arc).toHaveBeenCalled()
    expect(context.stroke).toHaveBeenCalledOnce()
  })
})

describe('saved image credit', () => {
  it.each([640, 1280])('centers a light-grey credit and vector heart at width %i', width => {
    const { canvas, context } = drawingCanvas(width)
    expect(renderImage(canvas, initialScene())).toBe(true)
    expect(context.setTransform).toHaveBeenLastCalledWith(width / STAGE_SIZE, 0, 0, width / STAGE_SIZE, 0, 0)
    expect(context.fillStyle).toBe('#b0b0b0')
    expect(context.font).toBe('12px sans-serif')
    expect(context.textBaseline).toBe('middle')
    const prefixWidth = 'Created with'.length * 6
    const suffixWidth = 'using turtle-trail.tech'.length * 6
    const left = (STAGE_SIZE - prefixWidth - suffixWidth - 20) / 2
    const right = left + prefixWidth + 20 + suffixWidth
    expect((left + right) / 2).toBe(STAGE_SIZE / 2)
    expect(context.fillText.mock.calls).toEqual([
      ['Created with', left, STAGE_SIZE - 18],
      ['using turtle-trail.tech', left + prefixWidth + 20, STAGE_SIZE - 18],
    ])
    expect(context.translate).toHaveBeenLastCalledWith(left + prefixWidth + 4, STAGE_SIZE - 24)
    expect(context.bezierCurveTo).toHaveBeenCalledTimes(4)
    expect(context.fill).toHaveBeenCalledOnce()
    expect(context.restore).toHaveBeenCalledOnce()
  })

  it('does not add the credit to the on-screen scene', () => {
    const { canvas, context } = drawingCanvas()
    expect(renderScene(canvas, initialScene())).toBe(true)
    expect(context.fillText).not.toHaveBeenCalled()
    expect(context.bezierCurveTo).not.toHaveBeenCalled()
  })

  it('reports unavailable canvas contexts', () => {
    const canvas = { getContext: () => null } as unknown as HTMLCanvasElement
    expect(renderImage(canvas, initialScene())).toBe(false)
  })
})
