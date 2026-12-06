export function ProjectPreview({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 120 86" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
      {id === 'square' && <><rect x="35" y="19" width="49" height="49" /><circle cx="35" cy="68" r="2.5" fill="currentColor" stroke="none" /></>}
      {id === 'triangle' && <path d="m60 15 32 55H28Z" />}
      {id === 'star' && <path d="m60 10 15 54-43-33h56L45 64Z" />}
      {id === 'spiral' && <path d="m59 44 5 1-2-8-12 3 5 16 21-8-11-25-31 15 19 37 43-24-29-49" transform="translate(0 4) scale(.9 1)" />}
      {id === 'flower' && Array.from({ length: 12 }, (_, index) => <rect key={index} x="60" y="16" width="27" height="27" transform={`rotate(${index * 30} 60 43)`} />)}
      {id === 'recipe' && Array.from({ length: 8 }, (_, index) => <rect key={index} x="60" y={43 - (12 + index * 2.5)} width={12 + index * 2.5} height={12 + index * 2.5} transform={`rotate(${index * 45} 60 43)`} />)}
    </svg>
  )
}
