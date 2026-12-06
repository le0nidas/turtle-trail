import { useLanguage } from '../i18n'
import { STAGE_SIZE } from '../logo/protocol'
import type { TurtleState } from '../logo/protocol'

export function EdgeDistances({ turtle }: { turtle: Pick<TurtleState, 'x' | 'y'> }) {
  const { t } = useLanguage()
  const half = STAGE_SIZE / 2
  const x = half + turtle.x
  const y = half - turtle.y
  const distances = {
    top: Math.round(y),
    right: Math.round(STAGE_SIZE - x),
    bottom: Math.round(STAGE_SIZE - y),
    left: Math.round(x),
    topLeft: Math.round(Math.hypot(x, y)),
    topRight: Math.round(Math.hypot(STAGE_SIZE - x, y)),
    bottomRight: Math.round(Math.hypot(STAGE_SIZE - x, STAGE_SIZE - y)),
    bottomLeft: Math.round(Math.hypot(x, STAGE_SIZE - y)),
  }
  const clampX = (value: number) => Math.max(65, Math.min(STAGE_SIZE - 65, value))
  const clampY = (value: number) => Math.max(20, Math.min(STAGE_SIZE - 20, value))
  const horizontalLabelY = (labelX: number) => {
    let labelY = clampY(y - 20)
    for (const verticalY of [clampY(y / 2), clampY((y + STAGE_SIZE) / 2)]) {
      if (Math.abs(clampX(labelX) - clampX(x)) < 128 && Math.abs(labelY - verticalY) < 40) {
        labelY = verticalY + (y < half ? 40 : -40)
      }
    }
    return labelY
  }
  const guides = [
    { edge: 'top', endX: x, endY: 0, labelX: x, labelY: y / 2 },
    { edge: 'right', endX: STAGE_SIZE, endY: y, labelX: (x + STAGE_SIZE) / 2, labelY: horizontalLabelY((x + STAGE_SIZE) / 2) },
    { edge: 'bottom', endX: x, endY: STAGE_SIZE, labelX: x, labelY: (y + STAGE_SIZE) / 2 },
    { edge: 'left', endX: 0, endY: y, labelX: x / 2, labelY: horizontalLabelY(x / 2) },
    { edge: 'topLeft', endX: 0, endY: 0, labelX: x / 2, labelY: y / 2 },
    { edge: 'topRight', endX: STAGE_SIZE, endY: 0, labelX: (x + STAGE_SIZE) / 2, labelY: y / 2 },
    { edge: 'bottomRight', endX: STAGE_SIZE, endY: STAGE_SIZE, labelX: (x + STAGE_SIZE) / 2, labelY: (y + STAGE_SIZE) / 2 },
    { edge: 'bottomLeft', endX: 0, endY: STAGE_SIZE, labelX: x / 2, labelY: (y + STAGE_SIZE) / 2 },
  ] as const
  const labels: { x: number, y: number }[] = []
  const positionedGuides = guides.map(guide => {
    const candidates = [0, -40, 40, -80, 80, -120, 120].flatMap(offsetY =>
      [0, -130, 130, -260, 260].map(offsetX => ({
        x: clampX(guide.labelX + offsetX),
        y: clampY(guide.labelY + offsetY),
      })))
    const position = candidates.find(candidate =>
      !(Math.abs(candidate.x - x) < 85 && Math.abs(candidate.y - y) < 40)
      && labels.every(label => Math.abs(candidate.x - label.x) >= 128 || Math.abs(candidate.y - label.y) >= 40))
      ?? candidates[0]
    labels.push(position)
    return { ...guide, labelX: position.x, labelY: position.y }
  })

  return (
    <svg className="edge-distances" viewBox={`0 0 ${STAGE_SIZE} ${STAGE_SIZE}`} role="img"
      aria-label={t('Distance to canvas edges and corners in steps: top {top}, right {right}, bottom {bottom}, left {left}, top left {topLeft}, top right {topRight}, bottom right {bottomRight}, bottom left {bottomLeft}.', distances)}>
      {guides.map(({ edge, endX, endY }) => (
        <line key={edge} x1={x} y1={y} x2={endX} y2={endY} />
      ))}
      {positionedGuides.map(({ edge, labelX, labelY }) => (
        <g key={edge} data-edge={edge} data-distance={distances[edge]}>
          <g transform={`translate(${labelX}, ${labelY})`}>
            <rect x="-60" y="-16" width="120" height="32" rx="8" />
            <text textAnchor="middle" dy=".35em">{t('{distance} steps', { distance: distances[edge] })}</text>
          </g>
        </g>
      ))}
    </svg>
  )
}
