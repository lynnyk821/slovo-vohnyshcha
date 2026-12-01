import Runes from './Runes.jsx'
import { ORDINALS, tidy } from '../lib/text.js'
import { ALL_HUES, hueFor } from '../lib/palette.js'

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']

const isFinalNext = (n, finalNumber) => n === finalNumber

function Flame() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <path d="M12 3c2 5.5 7 7.5 7 13a7 7 0 0 1-14 0c0-3.2 1.7-5 3.2-7 .6 2.1 1.6 3.2 2.7 3.2.6-3.2-.6-5.9 1.1-9.2z" fill="#fff" />
    </svg>
  )
}

// Стежка глав: вузли на нитці. Відкрита глава горить і має назву,
// закрита ще записана знаками, яких не прочитати.
export default function Trail({ storyId, count, chapters, state, onOpen }) {
  const finalNumber = count + 1
  const rows = [...Array.from({ length: count }, (_, i) => i + 1), ...(chapters[finalNumber] ? [finalNumber] : [])]

  return (
    <ol className="mt-7">
      {rows.map((n, i) => {
        const ch = chapters[n]
        const next = chapters[rows[i + 1]]
        const last = i === rows.length - 1
        const isFinal = n === finalNumber
        const slot = `${storyId}:${n}`
        const total = ch?.pages.length ?? 0
        const done = Boolean(state.done[slot])
        const pos = state.pos[slot] ?? 0
        const read = done ? total : pos
        const hue = hueFor(n)
        const nextHue = hueFor(rows[i + 1] ?? n)
        const caption = done ? 'прочитано' : pos > 0 ? `сторінка ${pos + 1} з ${total}` : isFinal ? 'відкрито' : 'ще не читано'

        return (
          <li key={n} className={`relative flex gap-4 ${last ? '' : 'pb-4'} ${isFinal ? 'fade-up' : ''}`}>
            {!last && (
              <span
                aria-hidden
                className={`absolute left-[1.2rem] top-11 bottom-1 w-0 border-l-[1.5px] ${ch && next ? '' : 'border-dashed border-frost-deep/60'}`}
                style={ch && next ? { borderImage: `linear-gradient(${hue.mid}, ${isFinalNext(rows[i + 1], finalNumber) ? hue.mid : nextHue.mid}) 1` } : undefined}
              />
            )}

            <span
              aria-hidden
              className={`relative z-10 mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full font-display text-[1.05rem] transition-colors duration-700 ${
                ch ? 'text-white' : 'border border-frost-deep/70 bg-paper text-frost-deep'
              }`}
              style={
                ch
                  ? {
                      background: isFinal ? ALL_HUES : `linear-gradient(135deg, ${hue.glow}, ${hue.deep})`,
                      boxShadow: `0 0 0 4px ${isFinal ? '#f6c177' : hue.halo}55, 0 3px 10px ${isFinal ? '#c2542d' : hue.deep}47`,
                      textShadow: '0 1px 2px rgba(0,0,0,0.25)',
                    }
                  : undefined
              }
            >
              {isFinal ? <Flame /> : ROMAN[n - 1]}
            </span>

            {ch ? (
              <button
                type="button"
                onClick={() => onOpen(n)}
                className="group min-w-0 flex-1 rounded-2xl border border-line bg-white/65 px-4 pt-3 pb-3.5 text-left shadow-[0_2px_12px_rgba(120,90,50,0.06)] transition active:scale-[0.985] hover:border-ember/50"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="text-[0.68rem] tracking-[0.2em] uppercase" style={{ color: isFinal ? '#b04a25' : hue.text }}>Глава {ORDINALS[n - 1] ?? n}</span>
                  <span className="text-[0.72rem] text-muted">{caption}</span>
                </span>
                <span className="mt-0.5 block font-display text-[1.4rem] leading-tight text-ink">{tidy(ch.title)}</span>
                <span className="mt-2.5 flex gap-[3px]" aria-hidden>
                  {ch.pages.map((_, k) => (
                    <span
                      key={k}
                      className="h-[3px] flex-1 rounded-full bg-line"
                      style={k < read || (k === pos && !done && pos > 0) ? { background: isFinal ? '#c2542d' : hue.deep } : undefined}
                    />
                  ))}
                </span>
              </button>
            ) : (
              <div className="min-w-0 flex-1 px-4 pt-1.5 pb-2">
                <span className="block text-[0.68rem] tracking-[0.2em] uppercase text-frost-deep">Глава {ORDINALS[n - 1] ?? n}</span>
                <Runes n={n} className="mt-2 text-frost-deep/80" />
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}
