import { glyphsFor, HEART_RUNE } from './Stone.jsx'

export function RuneMark({ n, final = false }) {
  return (
    <svg viewBox={final ? '94 90 32 40' : '-3 -3 14 20'} className="rune-mark" fill="none" stroke="currentColor" strokeWidth={final ? 1.5 : 1.25} strokeLinejoin="miter" aria-hidden>
      <path d={final ? HEART_RUNE : glyphsFor(n)[0]} />
    </svg>
  )
}

// Рядок із восьми знаків: так виглядає назва глави, яку ще не прочитано.
export default function Runes({ n, className = '', size = 15 }) {
  const step = 13
  return (
    <svg
      viewBox={`0 0 ${step * 8 - 4} 14`}
      height={size}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="butt"
      strokeLinejoin="miter"
      aria-hidden
    >
      {glyphsFor(n).map((d, k) => (
        <path key={k} d={d} transform={`translate(${k * step} 0)`} />
      ))}
    </svg>
  )
}
