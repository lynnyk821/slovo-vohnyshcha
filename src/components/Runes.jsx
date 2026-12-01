import { glyphsFor } from './Stone.jsx'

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
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {glyphsFor(n).map((d, k) => (
        <path key={k} d={d} transform={`translate(${k * step} 0)`} />
      ))}
    </svg>
  )
}
