import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ORDINALS, inline, tidy, unfold } from '../lib/text.js'

function Para({ block, first }) {
  const isNote = /^«.*»$/.test(block.x)
  return (
    <p className={`${isNote ? 'note' : ''} ${first ? 'dropcap' : ''} ${block.fresh ? 'fade-up' : ''}`}>
      {inline(block.x).map((part, i) => (part.em ? <em key={i}>{part.em}</em> : <span key={i}>{part.text}</span>))}
    </p>
  )
}

function Ask({ choice, onPick }) {
  return (
    <div className="my-7 fade-up" data-no-turn>
      <p className="text-center text-[0.7rem] tracking-[0.3em] uppercase text-ember">Вибір Карвен</p>
      <p className="mt-1.5 text-center font-display text-[1.6rem] leading-tight text-ink">{tidy(choice.prompt)}</p>
      <div className="mt-5 grid gap-3">
        {choice.options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => onPick(choice.id, o.id)}
            className="rounded-2xl border border-ember/40 bg-white/70 px-5 py-4 text-center text-[1.05rem] text-ink shadow-[0_2px_10px_rgba(194,84,45,0.07)] transition active:scale-[0.98] active:bg-ember-soft/60 hover:border-ember"
          >
            {tidy(o.label)}
          </button>
        ))}
      </div>
    </div>
  )
}

function Picked({ label }) {
  return (
    <p className="!my-6 flex items-center gap-3 !text-[0.78rem] tracking-[0.2em] uppercase text-ember/80 select-none">
      <span className="h-px flex-1 bg-ember-soft" />
      {tidy(label)}
      <span className="h-px flex-1 bg-ember-soft" />
    </p>
  )
}

export default function Reader({ storyId, chapter, state, patch, onExit, onFinale }) {
  const total = chapter.pages.length
  const n = chapter.number
  const slot = `${storyId}:${n}`
  const [page, setPage] = useState(() => Math.min(state.pos[slot] ?? 0, total - 1))
  const [nudge, setNudge] = useState(false)
  const [more, setMore] = useState(false)
  const scroller = useRef(null)
  const lastTurn = useRef(0)

  const { items, pending } = useMemo(() => unfold(chapter.pages[page], state.choices), [chapter, page, state.choices])
  const isLast = page === total - 1
  const isFinalChapter = Boolean(chapter.finale)
  const label = `Глава ${ORDINALS[n - 1] ?? n}`

  // памʼятаємо, де зупинилась
  useEffect(() => {
    patch((s) => ({
      pos: { ...s.pos, [slot]: page },
      ...(page === total - 1 && !pending ? { done: { ...s.done, [slot]: true } } : {}),
    }))
  }, [page, pending, slot, total, patch])

  useLayoutEffect(() => {
    scroller.current?.scrollTo(0, 0)
  }, [page])

  const measure = useCallback(() => {
    const el = scroller.current
    if (el) setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 12)
  }, [])
  useEffect(() => {
    measure()
    const t = setTimeout(measure, 700)
    window.addEventListener('resize', measure)
    return () => {
      clearTimeout(t)
      window.removeEventListener('resize', measure)
    }
  }, [measure, page, items.length])

  const turn = useCallback(
    (dir) => {
      const el = scroller.current
      if (!el) return
      lastTurn.current = Date.now()
      if (!state.hintSeen) patch(() => ({ hintSeen: true }))
      const step = el.clientHeight * 0.8
      if (dir > 0) {
        if (el.scrollHeight - el.scrollTop - el.clientHeight > 12) {
          el.scrollBy({ top: step, behavior: 'smooth' })
        } else if (pending) {
          setNudge(true)
          setTimeout(() => setNudge(false), 450)
        } else if (!isLast) {
          setPage((p) => p + 1)
        }
      } else if (el.scrollTop > 12) {
        el.scrollBy({ top: -step, behavior: 'smooth' })
      } else if (page > 0) {
        setPage((p) => p - 1)
      }
    },
    [pending, isLast, page, state.hintSeen, patch],
  )

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault()
        turn(1)
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault()
        turn(-1)
      } else if (e.key === 'Escape') {
        onExit()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [turn, onExit])

  function onTap(e) {
    if (e.target.closest('button, a, [data-no-turn]')) return
    if (window.getSelection()?.toString()) return
    const box = e.currentTarget.getBoundingClientRect()
    turn((e.clientX - box.left) / box.width < 0.28 ? -1 : 1)
  }

  function pick(id, opt) {
    // щойно гортала: кнопка могла виїхати просто під палець, такий тап не рахуємо
    // а серія швидких тапів підряд відсуває вибір далі, поки вона не зупиниться
    if (Date.now() - lastTurn.current < 600) {
      lastTurn.current = Date.now()
      return
    }
    patch((s) => ({ choices: { ...s.choices, [id]: opt } }))
  }

  let firstPara = page === 0
  return (
    <div className="h-screen-safe flex flex-col bg-paper">
      <header className="shrink-0 px-4 pt-3 pb-2">
        <div className="mx-auto max-w-xl flex items-center gap-3 text-muted">
          <button type="button" onClick={onExit} aria-label="До вогнища" className="-ml-2 p-2 text-xl leading-none">
            ←
          </button>
          <p className="flex-1 truncate text-center text-[0.7rem] tracking-[0.24em] uppercase">
            {label}
          </p>
          <p className="w-10 text-right text-xs tabular-nums">
            {page + 1}/{total}
          </p>
        </div>
        <div className="mx-auto max-w-xl mt-1.5 flex gap-1" aria-hidden>
          {chapter.pages.map((_, i) => (
            <span
              key={i}
              className={`h-[3px] flex-1 rounded-full transition-colors duration-500 ${i <= page ? 'bg-ember' : 'bg-line'}`}
            />
          ))}
        </div>
      </header>

      <div className="relative flex-1 min-h-0">
        <div
          ref={scroller}
          onClick={onTap}
          onScroll={measure}
          className="absolute inset-0 overflow-y-auto overscroll-contain no-scrollbar px-6 select-none sm:select-text"
        >
          <article key={page} className={`prose-story mx-auto max-w-xl pt-5 pb-24 fade-in ${nudge ? 'shake' : ''}`}>
            {page === 0 && (
              <div className="mb-8 mt-4 text-center">
                <p className="font-display text-sm tracking-[0.3em] uppercase text-ember">{label}</p>
                <h1 className="font-display font-semibold text-[2.3rem] leading-[1.05] mt-2 text-balance">
                  {tidy(chapter.title)}
                </h1>
                <span className="mt-5 mx-auto block h-px w-14 bg-ember-soft" />
              </div>
            )}

            {items.map((b, i) => {
              if (b.t === 'ask') return <Ask key={`ask-${b.choice.id}`} choice={b.choice} onPick={pick} />
              if (b.t === 'picked') return <Picked key={`picked-${b.id}`} label={b.label} />
              const first = firstPara
              firstPara = false
              return <Para key={i} block={b} first={first} />
            })}

            {isLast && !pending && (
              <div className="mt-12 text-center fade-up" data-no-turn>
                <span className="mx-auto block h-px w-14 bg-ember-soft" />
                {chapter.ending && <p className="!mt-6 italic text-ink-soft !text-base">{tidy(chapter.ending)}</p>}
                <button
                  type="button"
                  onClick={isFinalChapter ? onFinale : onExit}
                  className="mt-4 rounded-2xl bg-ember px-7 py-3 text-white active:scale-[0.97] transition"
                >
                  {isFinalChapter ? 'Скласти слово' : 'До вогнища'}
                </button>
              </div>
            )}
          </article>
        </div>

        <div
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-paper to-transparent transition-opacity duration-300 ${more ? 'opacity-100' : 'opacity-0'}`}
        />
        {!state.hintSeen && page === 0 && (
          <p className="pointer-events-none absolute inset-x-0 bottom-4 mx-auto w-fit rounded-full bg-paper/90 px-4 py-1.5 text-center text-xs text-muted shadow-sm fade-in">
            торкнись екрана, щоб гортати
          </p>
        )}
      </div>
    </div>
  )
}
