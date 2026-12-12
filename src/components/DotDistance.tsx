import { useLanguage } from '../i18n'
import { STAGE_SIZE } from '../logo/protocol'
import type { TurtleState } from '../logo/protocol'

export function DotDistance({ turtle, dot }: {
  turtle: Pick<TurtleState, 'x' | 'y'>
  dot: { x: number, y: number }
}) {
  const { t } = useLanguage()
  const x = STAGE_SIZE / 2 + turtle.x
  const y = STAGE_SIZE / 2 - turtle.y
  const distance = Math.round(Math.hypot(dot.x - x, dot.y - y))
  const labelX = Math.max(70, Math.min(STAGE_SIZE - 70, dot.x))
  const labelY = dot.y < 60 ? dot.y + 36 : dot.y - 28

  return (
    <svg className="dot-distance" viewBox={`0 0 ${STAGE_SIZE} ${STAGE_SIZE}`} role="img"
      aria-label={t('Distance to selected dot: {distance} steps.', { distance })}>
      <line x1={x} y1={y} x2={dot.x} y2={dot.y} />
      <circle cx={dot.x} cy={dot.y} r="6" />
      <g transform={`translate(${labelX}, ${labelY})`}>
        <rect x="-65" y="-16" width="130" height="32" rx="8" />
        <text textAnchor="middle" dy=".35em">{t('{distance} steps', { distance })}</text>
      </g>
    </svg>
  )
}
