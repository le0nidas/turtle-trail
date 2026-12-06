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
  ] as const

  return (
    <svg className="edge-distances" viewBox={`0 0 ${STAGE_SIZE} ${STAGE_SIZE}`} role="img"
      aria-label={t('Distance to canvas edges in steps: top {top}, right {right}, bottom {bottom}, left {left}.', distances)}>
      {guides.map(({ edge, endX, endY, labelX, labelY }) => (
        <g key={edge} data-edge={edge} data-distance={distances[edge]}>
          <line x1={x} y1={y} x2={endX} y2={endY} />
          <g transform={`translate(${clampX(labelX)}, ${clampY(labelY)})`}>
            <rect x="-60" y="-16" width="120" height="32" rx="8" />
            <text textAnchor="middle" dy=".35em">{t('{distance} steps', { distance: distances[edge] })}</text>
          </g>
        </g>
      ))}
    </svg>
  )
}
