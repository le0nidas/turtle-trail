export function Turtle({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <g fill="currentColor">
        <ellipse cx="32" cy="33" rx="15" ry="18" />
        <circle cx="32" cy="10" r="6.5" />
        <ellipse cx="14.5" cy="23" rx="4.5" ry="7" transform="rotate(-38 14.5 23)" />
        <ellipse cx="49.5" cy="23" rx="4.5" ry="7" transform="rotate(38 49.5 23)" />
        <ellipse cx="18" cy="47" rx="4.5" ry="6" transform="rotate(35 18 47)" />
        <ellipse cx="46" cy="47" rx="4.5" ry="6" transform="rotate(-35 46 47)" />
        <path d="m29 49 3 9 3-9" />
      </g>
      <path d="m32 22 9 6v11l-9 6-9-6V28Z" stroke="var(--turtle-shell, #f5f8e8)" strokeWidth="1.7" />
      <path d="m23 28-5-3m23 3 5-3M23 39l-5 5m23-5 5 5M32 22v-7m0 30v6" stroke="var(--turtle-shell, #f5f8e8)" strokeWidth="1.4" />
    </svg>
  )
}
