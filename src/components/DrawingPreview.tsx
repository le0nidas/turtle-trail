import { useEffect, useRef } from 'react'
import { STAGE_SIZE } from '../logo/protocol'
import type { Scene } from '../logo/protocol'

export function DrawingPreview({ scene }: { scene: Scene }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const context = canvas.current?.getContext('2d')
    if (!context) return
    context.setTransform(2, 0, 0, 2, 0, 0)
    context.clearRect(0, 0, STAGE_SIZE, STAGE_SIZE)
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
  }, [scene])

  return <canvas ref={canvas} className="drawing-preview" data-testid="drawing-preview"
    data-segments={scene.segments.length} width={STAGE_SIZE * 2} height={STAGE_SIZE * 2} aria-hidden="true" />
}
