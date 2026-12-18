import { useLanguage } from '../i18n'
import { STAGE_SIZE } from '../logo/protocol'
import type { TurtleState } from '../logo/protocol'

export function DotDistance({ turtle, dot }: {
  turtle: Pick<TurtleState, 'x' | 'y' | 'heading'>
  dot: { x: number, y: number }
}) {
  const { t } = useLanguage()
  const x = STAGE_SIZE / 2 + turtle.x
  const y = STAGE_SIZE / 2 - turtle.y
  const dx = dot.x - x
  const dy = y - dot.y
  const distance = Math.round(Math.hypot(dx, dy))
  const heading = Math.atan2(dx, dy) * 180 / Math.PI
  const clockwise = ((heading - turtle.heading) % 360 + 360) % 360
  const turn = clockwise > 180 ? clockwise - 360 : clockwise
  const degrees = Math.round(Math.abs(turn) * 10) / 10
  const showTurn = Math.hypot(dx, dy) > 1e-8 && degrees > 0
  const turnLabel = t(turn < 0 ? '{degrees}° left' : '{degrees}° right', { degrees })
  const description = t('Distance to selected dot: {distance} steps.', { distance })
  const turnDescription = t(turn < 0 ? 'Turn left {degrees} degrees.' : 'Turn right {degrees} degrees.', { degrees })
  const halfWidth = showTurn ? 95 : 65
  const height = showTurn ? 54 : 32
  const labelX = Math.max(halfWidth + 5, Math.min(STAGE_SIZE - halfWidth - 5, dot.x))
  const labelY = dot.y < height + 28 ? dot.y + 20 : dot.y - height - 12

  return (
    <svg className="dot-distance" viewBox={`0 0 ${STAGE_SIZE} ${STAGE_SIZE}`} role="img"
      aria-label={showTurn ? `${description} ${turnDescription}` : description}>
      <line x1={x} y1={y} x2={dot.x} y2={dot.y} />
      <circle cx={dot.x} cy={dot.y} r="6" />
      <g transform={`translate(${labelX}, ${labelY})`}>
        <rect x={-halfWidth} width={halfWidth * 2} height={height} rx="8" />
        <text textAnchor="middle" y="16" dy=".35em">{t('{distance} steps', { distance })}</text>
        {showTurn && <text className="dot-turn" textAnchor="middle" y="39" dy=".35em">{turnLabel}</text>}
      </g>
    </svg>
  )
}
