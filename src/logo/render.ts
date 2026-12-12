import { STAGE_SIZE } from './protocol'
import type { Scene } from './protocol'

export const GRID_SPACING = 20

export function renderScene(canvas: HTMLCanvasElement, scene: Scene, grid = false, axes = grid) {
  const context = canvas.getContext('2d')
  if (!context) return false
  const scale = canvas.width / STAGE_SIZE
  context.setTransform(scale, 0, 0, scale, 0, 0)
  context.fillStyle = scene.turtle.background
  context.fillRect(0, 0, STAGE_SIZE, STAGE_SIZE)
  if (grid) {
    context.fillStyle = '#7b9182'
    for (let x = 0; x <= STAGE_SIZE; x += GRID_SPACING) {
      for (let y = 0; y <= STAGE_SIZE; y += GRID_SPACING) {
        context.beginPath()
        context.arc(x, y, 1.5, 0, Math.PI * 2)
        context.fill()
      }
    }
    if (axes) {
      context.strokeStyle = '#a8b8ad'
      context.lineWidth = 0.9
      context.beginPath()
      context.moveTo(STAGE_SIZE / 2, 0)
      context.lineTo(STAGE_SIZE / 2, STAGE_SIZE)
      context.moveTo(0, STAGE_SIZE / 2)
      context.lineTo(STAGE_SIZE, STAGE_SIZE / 2)
      context.stroke()
    }
  }
  context.translate(STAGE_SIZE / 2, STAGE_SIZE / 2)
  context.scale(1, -1)
  context.lineCap = 'round'
  context.lineJoin = 'round'
  for (const line of scene.segments) {
    context.strokeStyle = line.color
    context.lineWidth = line.width
    context.beginPath()
    context.moveTo(line.x1, line.y1)
    context.lineTo(line.x2, line.y2)
    context.stroke()
  }
  return true
}

export function renderImage(canvas: HTMLCanvasElement, scene: Scene) {
  const context = canvas.getContext('2d')
  if (!context || !renderScene(canvas, scene)) return false

  const scale = canvas.width / STAGE_SIZE
  context.save()
  context.setTransform(scale, 0, 0, scale, 0, 0)
  context.fillStyle = '#b0b0b0'
  context.font = '12px sans-serif'
  context.textAlign = 'left'
  context.textBaseline = 'middle'
  const prefix = 'Created with'
  const suffix = 'using turtle-trail.tech'
  const prefixWidth = context.measureText(prefix).width
  const suffixWidth = context.measureText(suffix).width
  const heartSize = 12
  const gap = 4
  const x = (STAGE_SIZE - prefixWidth - suffixWidth - heartSize - gap * 2) / 2
  const y = STAGE_SIZE - 18
  context.fillText(prefix, x, y)
  context.fillText(suffix, x + prefixWidth + heartSize + gap * 2, y)

  context.translate(x + prefixWidth + gap, y - heartSize / 2)
  context.beginPath()
  context.moveTo(6, 12)
  context.bezierCurveTo(4, 10, 0, 7, 0, 3.5)
  context.bezierCurveTo(0, -0.5, 4, -1, 6, 2)
  context.bezierCurveTo(8, -1, 12, -0.5, 12, 3.5)
  context.bezierCurveTo(12, 7, 8, 10, 6, 12)
  context.closePath()
  context.fill()
  context.restore()
  return true
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function safeFilename(title: string): string {
  return title.replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 80) || 'my-turtle-drawing'
}
