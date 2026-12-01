import { useId } from 'react'
import { STONE } from '../lib/palette.js'

const C = 110
const R_IN = 27
const STARTS = [180, 270, 0, 90]
const rad = (deg) => (deg * Math.PI) / 180
const pt = (r, deg) => [C + r * Math.cos(rad(deg)), C + r * Math.sin(rad(deg))]

// Кутові знаки, спільні для каменю, стежки й поля введення.
export const GLYPHS = [
  'M4 0V14M4 1L0 5M4 1L8 5M4 8L0 12M4 8L8 12',
  'M4 0V14M0 4L4 8L8 4M0 10L4 14L8 10',
  'M4 0L0 5L4 10L8 5ZM4 10V14',
  'M4 0V14M0 1L4 5L8 1M0 8L4 4L8 8',
  'M0 0L8 7L0 14M8 0L0 7L8 14',
  'M4 0V14M0 4L4 0L8 4M0 11L4 7L8 11',
  'M0 0V14M8 0V14M0 2L8 8M0 8L8 14',
  'M4 0L0 4L4 8L8 4ZM4 8L0 12M4 8L8 12M4 8V14',
  'M4 0V14M0 3L4 7L8 3M0 7L4 11L8 7',
  'M0 2L4 6L8 2M0 8L4 12L8 8M4 0V14',
]

export const glyphsFor = (n) => Array.from({ length: 8 }, (_, k) => GLYPHS[((n - 1) * 3 + k) % GLYPHS.length])
export const HEART_RUNE = 'M110 94V126M110 96L99 106L110 116L121 106ZM100 117L110 126L120 117'

function sector(start) {
  const outer = [92, 96, 93, 97, 94, 95, 92].map((r, i) => pt(r, start + i * 15))
  const [x1, y1] = pt(R_IN, start)
  const [x2, y2] = pt(R_IN, start + 90)
  return `M${x1} ${y1}${outer.map(([x, y]) => `L${x} ${y}`).join('')}L${x2} ${y2}A${R_IN} ${R_IN} 0 0 0 ${x1} ${y1}Z`
}

function activate(event, action) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    action()
  }
}

export default function Stone({ lit, finalOpen, justLit, onPick, sealed = false }) {
  const id = useId().replace(/:/g, '')
  const url = (name) => `url(#${id}-${name})`

  return (
    <svg viewBox="0 0 220 220" className="stone-emblem w-full h-full overflow-visible" role="group" aria-label={sealed ? 'Запечатана історія' : 'Камінь вогнища'}>
      <defs>
        <linearGradient id={`${id}-stone`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={STONE.light} />
          <stop offset="0.45" stopColor={STONE.face} />
          <stop offset="1" stopColor={STONE.dark} />
        </linearGradient>
        <filter id={`${id}-rough`} x="-8%" y="-8%" width="116%" height="116%">
          <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="3" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.3" />
        </filter>
        <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="3" seed="17" />
          <feColorMatrix type="saturate" values="0" />
          <feComposite in2="SourceGraphic" operator="in" />
          <feBlend in2="SourceGraphic" mode="soft-light" />
        </filter>
        <filter id={`${id}-glow`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="1.7" />
        </filter>
      </defs>

      <ellipse cx="110" cy="207" rx="65" ry="4" fill={STONE.dark} opacity="0.12" />
      {STARTS.map((start, i) => {
        const on = !sealed && lit[i]
        const mid = start + 45
        const action = () => onPick(i + 1)
        return (
          <g key={i} transform={`translate(${2 * Math.cos(rad(mid))} ${2 * Math.sin(rad(mid))})`}
            className={`stone-quarter ${on ? 'stone-quarter-active' : ''} ${justLit === i + 1 ? 'kindle' : ''}`}
            role={on ? 'button' : undefined} tabIndex={on ? 0 : undefined}
            aria-label={on ? `Відкрити главу ${i + 1}` : undefined}
            onClick={on ? action : undefined} onKeyDown={on ? (event) => activate(event, action) : undefined}>
            <path d={sector(start)} fill={STONE.cut} transform="translate(0 2)" />
            <path className="stone-face" d={sector(start)} fill={url('stone')} stroke={STONE.edge} strokeWidth="0.7" filter={url('rough')} />
            <path d={sector(start)} fill={STONE.face} filter={url('grain')} opacity="0.25" pointerEvents="none" />
            <path d={`M${pt(86, start + 8).join(' ')}L${pt(77, start + 18).join(' ')}L${pt(80, start + 28).join(' ')}`}
              fill="none" stroke={STONE.cut} strokeWidth="0.8" opacity="0.6" pointerEvents="none" />
            {glyphsFor(i + 1).map((d, k) => {
              const a = start + 11 + k * 68 / 7
              const [x, y] = pt(65, a)
              return (
                <g key={k} transform={`translate(${x} ${y}) rotate(${a + 90}) scale(0.7) translate(-4 -7)`} fill="none" strokeLinejoin="miter" pointerEvents="none">
                  <path d={d} stroke={STONE.cut} strokeWidth="3.4" />
                  {on && <path d={d} stroke={STONE.glow} strokeWidth="3" filter={url('glow')} opacity="0.65" />}
                  <path d={d} stroke={on ? STONE.lit : STONE.dormant} strokeWidth={on ? 1.5 : 1.1} opacity={on ? 1 : 0.6} />
                </g>
              )
            })}
          </g>
        )
      })}

      <g className={`stone-heart ${finalOpen ? 'stone-quarter-active' : ''}`} role={finalOpen ? 'button' : undefined} tabIndex={finalOpen ? 0 : undefined}
        aria-label={finalOpen ? 'Відкрити фінальну главу' : undefined} onClick={finalOpen ? () => onPick(5) : undefined}
        onKeyDown={finalOpen ? (event) => activate(event, () => onPick(5)) : undefined}>
        <path d="M94 91L110 86L126 92L132 110L124 128L108 133L91 125L86 108Z" fill={url('stone')} stroke={STONE.edge} strokeWidth="0.7" filter={url('rough')} />
        <path d={HEART_RUNE} fill="none" stroke={STONE.cut} strokeWidth="3.5" />
        {finalOpen && <path d={HEART_RUNE} fill="none" stroke={STONE.glow} strokeWidth="3" filter={url('glow')} />}
        <path d={HEART_RUNE} fill="none" stroke={finalOpen ? STONE.lit : STONE.dormant} strokeWidth="1.2" opacity={finalOpen ? 1 : 0.4} />
      </g>
    </svg>
  )
}
