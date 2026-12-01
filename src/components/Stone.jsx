// Камінь вогнища: чотири чверті, на кожній вісім знаків.
// Відкрита чверть горить, закрита лежить під памороззю.
import { HUES } from '../lib/palette.js'

const C = 110
const R_OUT = 96
const R_IN = 30
const GAP = 3.2

export const GLYPHS = [
  'M1 0V14M1 1L7 4M1 6L7 9',
  'M1 14V0L7 5V14',
  'M2 0V14M2 3L7 7L2 11',
  'M1 0V14M1 0L7 4L1 8L7 14',
  'M6 0L1 7L6 14',
  'M0 0L8 14M8 0L0 14',
  'M4 0V14M0 4L4 0L8 4',
  'M1 0V14M7 0V14M1 3L7 8',
  'M4 0V14M0 3L8 9',
  'M0 14L4 0L8 14M2 8H6',
]

// Вісім знаків чверті з номером n (від 1): ті самі, що висічені на камені.
export const glyphsFor = (n) => Array.from({ length: 8 }, (_, k) => GLYPHS[((n - 1) * 3 + k) % GLYPHS.length])

// Чверті за годинниковою стрілкою, перша зверху зліва.
const STARTS = [180, 270, 0, 90]

const rad = (deg) => (deg * Math.PI) / 180
const pt = (r, deg) => [C + r * Math.cos(rad(deg)), C + r * Math.sin(rad(deg))]

function sector(start) {
  const end = start + 90
  const [x1, y1] = pt(R_IN, start)
  const [x2, y2] = pt(R_OUT, start)
  const [x3, y3] = pt(R_OUT, end)
  const [x4, y4] = pt(R_IN, end)
  return `M${x1} ${y1}L${x2} ${y2}A${R_OUT} ${R_OUT} 0 0 1 ${x3} ${y3}L${x4} ${y4}A${R_IN} ${R_IN} 0 0 0 ${x1} ${y1}Z`
}

export default function Stone({ lit, finalOpen, justLit, onPick }) {
  return (
    <svg viewBox="0 0 220 220" className="w-full h-full overflow-visible" role="img" aria-label="Камінь вогнища">
      <defs>
        {HUES.map((h) => (
          <radialGradient key={h.name} id={`lit-${h.name}`} cx="50%" cy="50%" r="50%" gradientUnits="userSpaceOnUse" fx={C} fy={C}>
            <stop offset="0.2" stopColor={h.glow} />
            <stop offset="0.65" stopColor={h.mid} />
            <stop offset="1" stopColor={h.deep} />
          </radialGradient>
        ))}
        <radialGradient id="cold" cx="50%" cy="50%" r="50%" gradientUnits="userSpaceOnUse" fx={C} fy={C}>
          <stop offset="0.2" stopColor="#f1f3f2" />
          <stop offset="1" stopColor="#d5dee2" />
        </radialGradient>
        <filter id="chisel" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="5" />
        </filter>
        <filter id="halo" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>

      {lit.some(Boolean) && (
        <g filter="url(#halo)" opacity="0.55">
          {STARTS.map((s, i) => lit[i] && <path key={i} d={sector(s)} fill={HUES[i].halo} />)}
        </g>
      )}

      {STARTS.map((start, i) => {
        const on = lit[i]
        const hue = HUES[i]
        const mid = start + 45
        const dx = GAP * Math.cos(rad(mid))
        const dy = GAP * Math.sin(rad(mid))
        return (
          <g
            key={i}
            transform={`translate(${dx} ${dy})`}
            className={`${on ? 'cursor-pointer' : ''} ${justLit === i + 1 ? 'kindle' : ''}`}
            onClick={on ? () => onPick(i + 1) : undefined}
            style={{ transition: 'opacity .6s' }}
          >
            <path
              d={sector(start)}
              filter="url(#chisel)"
              fill={on ? `url(#lit-${hue.name})` : 'url(#cold)'}
              stroke={on ? hue.edge : '#bccad0'}
              strokeWidth="1.2"
              style={{ transition: 'fill .8s, stroke .8s' }}
            />
            {Array.from({ length: 8 }, (_, k) => {
              const a = start + 11 + (k * 68) / 7
              const [x, y] = pt(66, a)
              return (
                <path
                  key={k}
                  d={GLYPHS[(i * 3 + k) % GLYPHS.length]}
                  transform={`translate(${x} ${y}) rotate(${a + 90}) scale(0.62) translate(-4 -7)`}
                  fill="none"
                  stroke={on ? hue.rune : '#b3c1c8'}
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={on ? 0.85 : 0.75}
                />
              )
            })}
          </g>
        )
      })}

      <g className={finalOpen ? 'cursor-pointer' : ''} onClick={finalOpen ? () => onPick(5) : undefined}>
        <circle cx={C} cy={C} r={R_IN - 6} fill={finalOpen ? '#fff3dc' : '#faf6ee'} stroke={finalOpen ? '#e58a4e' : '#e4d9c6'} strokeWidth="1.2" />
        {finalOpen && (
          <g className="breathe">
            <path
              d="M110 94c2.6 7 10 10 10 19a10 10 0 0 1-20 0c0-4.6 2.4-7 4.6-10 .8 3 2.2 4.6 3.8 4.6.8-4.6-.8-8.4 1.6-13.6z"
              fill="#c2542d"
            />
            <path d="M110 110c1.5 3 4.5 4.5 4.5 8a4.5 4.5 0 0 1-9 0c0-3 3-5 4.5-8z" fill="#f6c177" />
          </g>
        )}
      </g>
    </svg>
  )
}
