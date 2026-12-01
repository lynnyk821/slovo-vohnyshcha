import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

// Фінал: чотири коди, хвости гаснуть, початки складаються у фразу.
// Етапи: 0 коди зʼявляються, 1 хвости гаснуть, 2 літери злітаються, 3 світіння.
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function Finale({ finale, onExit }) {
  const [stage, setStage] = useState(() => (reduced() ? 3 : 0))
  const [run, setRun] = useState(0)
  const els = useRef({})
  const before = useRef(null)

  const rows = useMemo(
    () =>
      finale.codes.map((code, r) =>
        [...code].map((ch, i) => ({ id: `${r}-${i}`, ch, kept: i < finale.keep[r] })),
      ),
    [finale],
  )

  // ті самі літери, розкладені за словами фрази
  const lines = useMemo(() => {
    const kept = rows.flat().filter((l) => l.kept)
    let k = 0
    return finale.phrase.map((words) => words.map((w) => [...w].map(() => kept[k++])))
  }, [rows, finale])

  const snapshot = useCallback(() => {
    const m = {}
    for (const [id, el] of Object.entries(els.current)) if (el) m[id] = el.getBoundingClientRect()
    before.current = m
  }, [])

  useEffect(() => {
    if (reduced()) return
    const t = [
      setTimeout(() => setStage(1), 2600),
      setTimeout(() => {
        snapshot()
        setStage(2)
      }, 5200),
      setTimeout(() => setStage(3), 7400),
    ]
    return () => t.forEach(clearTimeout)
  }, [run, snapshot])

  // FLIP: літери перелітають зі старих місць на нові
  useLayoutEffect(() => {
    if (stage !== 2 || !before.current) return
    const moved = []
    for (const [id, el] of Object.entries(els.current)) {
      const old = before.current[id]
      if (!el || !old) continue
      const now = el.getBoundingClientRect()
      el.style.transition = 'none'
      el.style.transform = `translate(${old.left - now.left}px, ${old.top - now.top}px)`
      moved.push(el)
    }
    before.current = null
    const raf = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        moved.forEach((el, i) => {
          el.style.transition = `transform 1.7s cubic-bezier(.22,.8,.2,1) ${i * 35}ms`
          el.style.transform = ''
        })
      }),
    )
    return () => cancelAnimationFrame(raf)
  }, [stage])

  const setEl = (id) => (el) => {
    if (el) els.current[id] = el
    else delete els.current[id]
  }

  const letter = 'inline-block w-[0.84em] text-center'

  return (
    <main className="h-screen-safe flex flex-col items-center justify-center px-4 bg-paper overflow-hidden">
      <div
        className="font-display font-semibold text-ink leading-[1.25] text-[clamp(2rem,10vw,3.4rem)] min-h-[5.2em] flex flex-col items-center justify-center"
        aria-label={stage >= 2 ? finale.phrase.flat().join(' ') : undefined}
      >
        {stage < 2
          ? rows.map((row, r) => (
              <div key={`${run}-${r}`} className="whitespace-nowrap fade-up" style={{ animationDelay: `${r * 280}ms` }}>
                <span
                  className={`${letter} text-muted transition-opacity duration-[1800ms]`}
                  style={{ opacity: stage >= 1 ? 0 : 0.6 }}
                >
                  #
                </span>
                {row.map((l) => (
                  <span
                    key={l.id}
                    ref={l.kept ? setEl(l.id) : undefined}
                    className={`${letter} transition-[opacity,color] duration-[1800ms]`}
                    style={l.kept ? { color: stage >= 1 ? 'var(--color-ember)' : undefined } : { opacity: stage >= 1 ? 0 : 1 }}
                  >
                    {l.ch}
                  </span>
                ))}
              </div>
            ))
          : lines.map((words, li) => (
              <div key={li} className={`whitespace-nowrap text-ember ${stage >= 3 ? 'ember-glow' : ''}`}>
                {words.map((w, wi) => (
                  <span key={wi} className="inline-block mx-[0.22em]">
                    {w.map((l) => (
                      <span key={l.id} ref={setEl(l.id)} className={letter}>
                        {l.ch}
                      </span>
                    ))}
                  </span>
                ))}
              </div>
            ))}
      </div>

      <div
        className={`mt-14 flex gap-6 text-sm text-muted transition-opacity duration-1000 ${stage >= 3 ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      >
        <button
          type="button"
          onClick={() => {
            els.current = {}
            setStage(0)
            setRun((x) => x + 1)
          }}
          className="underline decoration-dotted underline-offset-4"
        >
          ще раз
        </button>
        <button type="button" onClick={onExit} className="underline decoration-dotted underline-offset-4">
          до вогнища
        </button>
      </div>
    </main>
  )
}
