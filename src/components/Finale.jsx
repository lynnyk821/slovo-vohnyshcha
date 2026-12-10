import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

// Фінал: ніч над долиною, знизу світло вогнища. Чотири коди зʼявляються холодними, як іней,
// зайві знаки тануть попелом, літери фрази розгоряються й злітаються у фразу.
// Етапи: 0 коди зʼявляються, 1 зайве тане, літери фрази жевріють, 2 літери злітаються, 3 фраза горить.
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function Finale({ finale, onExit }) {
  const [stage, setStage] = useState(() => (reduced() ? 3 : 0))
  const [run, setRun] = useState(0)
  const els = useRef({})
  const before = useRef(null)

  // keep: скільки перших знаків коду лишається, або список місць у порядку фрази (літери розкидані)
  const order = useMemo(
    () => finale.keep.map((keep) => (Array.isArray(keep) ? keep : Array.from({ length: keep }, (_, i) => i))),
    [finale],
  )

  const rows = useMemo(
    () =>
      finale.codes.map((code, r) =>
        [...code].map((ch, i) => ({ id: `${r}-${i}`, i, ch, kept: order[r].includes(i) })),
      ),
    [finale, order],
  )

  // ті самі літери, розкладені за словами фрази
  const lines = useMemo(() => {
    const kept = order.flatMap((places, r) => places.map((i) => rows[r][i]))
    let k = 0
    return finale.phrase.map((words) => words.map((w) => [...w].map(() => kept[k++])))
  }, [rows, order, finale])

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
  // іскри від вогнища: місце, відхилення й темп у кожної свої, але сталі між перемальовуваннями
  const sparks = useMemo(
    () => Array.from({ length: 26 }, (_, i) => {
      const r = (k) => ((Math.sin((i + 1) * 9301 + k * 49297) + 1) / 2) % 1
      return { left: 18 + r(1) * 64, drift: (r(2) - 0.5) * 140, delay: r(3) * 7, time: 5 + r(4) * 4, size: 2 + r(5) * 3 }
    }),
    [],
  )
  // літери фрази розгоряються не разом, а одна за одною
  const litOrder = useMemo(() => {
    const m = {}
    let k = 0
    order.forEach((places, r) => places.forEach((i) => (m[`${r}-${i}`] = k++)))
    return m
  }, [order])

  return (
    <main className={`finale-screen h-screen-safe flex flex-col items-center justify-center px-4 overflow-hidden ${stage >= 3 ? 'is-blazing' : ''}`}>
      <div className="finale-fire" aria-hidden />
      {!reduced() && (
        <div className={`finale-sparks ${stage >= 1 ? 'is-lit' : ''}`} aria-hidden>
          {sparks.map((p, i) => (
            <i key={i} style={{ left: `${p.left}%`, '--drift': `${p.drift}px`, '--size': `${p.size}px`, animationDelay: `${p.delay}s`, animationDuration: `${p.time}s` }} />
          ))}
        </div>
      )}

      <div
        className="relative font-display font-semibold leading-[1.25] text-[clamp(2rem,10vw,3.4rem)] min-h-[5.2em] flex flex-col items-center justify-center"
        aria-label={stage >= 2 ? finale.phrase.flat().join(' ') : undefined}
      >
        <div className="finale-halo" aria-hidden />
        {stage < 2
          ? rows.map((row, r) => (
              <div key={`${run}-${r}`} className="whitespace-nowrap finale-row" style={{ animationDelay: `${r * 380}ms` }}>
                {row.map((l) => (
                  <span
                    key={l.id}
                    ref={l.kept ? setEl(l.id) : undefined}
                    className={`${letter} finale-rune ${stage >= 1 ? (l.kept ? 'is-lit' : 'is-ash') : ''}`}
                    style={{ transitionDelay: stage >= 1 ? `${l.kept ? litOrder[l.id] * 70 : (l.i * 53 + r * 131) % 700}ms` : '0ms' }}
                  >
                    {l.ch}
                  </span>
                ))}
              </div>
            ))
          : lines.map((words, li) => (
              <div key={li} className={`whitespace-nowrap finale-phrase ${stage >= 3 ? 'is-burning' : ''}`}>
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
        className={`finale-actions relative mt-14 flex gap-6 text-sm transition-opacity duration-1000 ${stage >= 3 ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      >
        <button
          type="button"
          onClick={() => {
            els.current = {}
            setStage(0)
            setRun((x) => x + 1)
          }}
        >
          ще раз
        </button>
        <button type="button" onClick={onExit}>
          до вогнища
        </button>
      </div>
    </main>
  )
}
