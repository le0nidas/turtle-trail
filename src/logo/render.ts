import { STAGE_SIZE } from './protocol'
import type { Scene } from './protocol'

export const GRID_SPACING = 20

export function renderScene(canvas: HTMLCanvasElement, scene: Scene, grid = false) {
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
    context.strokeStyle = '#a8b8ad'
    context.lineWidth = 0.9
    context.beginPath()
    context.moveTo(STAGE_SIZE / 2, 0)
    context.lineTo(STAGE_SIZE / 2, STAGE_SIZE)
    context.moveTo(0, STAGE_SIZE / 2)
    context.lineTo(STAGE_SIZE, STAGE_SIZE / 2)
    context.stroke()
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
