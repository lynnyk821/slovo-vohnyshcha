import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ORDINALS, flowBlocks, inline, tidy, unfold } from '../lib/text.js'
import Choice from './Choice.jsx'
import StoryImage from './StoryImage.jsx'
import { loadImages } from '../lib/images.js'
import Loot from './Loot.jsx'
import Fight from './Fight.jsx'
import Riddle from './Riddle.jsx'
import Gifts from './Gifts.jsx'
import { add } from '../lib/game.js'

function Para({ block, first }) {
  const isNote = /^«.*»$/.test(block.x)
  return (
    <p className={`${isNote ? 'note' : ''} ${first ? 'dropcap' : ''} ${block.fresh ? 'fade-up' : ''}`}>
      {inline(block.x).map((part, i) => (part.em ? <em key={i}>{part.em}</em> : <span key={i}>{part.text}</span>))}
    </p>
  )
}

function Picked({ label, id }) {
  return (
    <p data-picked={id} tabIndex={-1} className="reader-picked select-none">
      <span>{tidy(label)}</span>
    </p>
  )
}

export default function Reader({ storyId, chapter, state, patch, onExit, onFinale, branches = [], onBranch }) {
  const total = chapter.pages.length
  const n = chapter.number
  const slot = `${storyId}:${n}`
  const [page, setPage] = useState(() => Math.min(state.pos[slot] ?? 0, total - 1))
  const [nudge, setNudge] = useState(false)
  const [more, setMore] = useState(false)
  const [canUp, setCanUp] = useState(false)
  const [choicePage, setChoicePage] = useState(null)
  const returnTo = useRef(null)
  const scroller = useRef(null)
  const lastTurn = useRef(0)
  const landAtEnd = useRef(false) // прийшли назад прокруткою: показуємо кінець попередньої сторінки
  const wheel = useRef({ sum: 0, at: 0, edge: 0 })
  const [hover, setHover] = useState(0) // -1 курсор у зоні «назад», 1 у зоні «далі»

  const { items, pending, blocked } = useMemo(() => unfold(flowBlocks(chapter.pages[page]), state.choices, state.won), [chapter, page, state.choices, state.won])
  // картинки глави підтягуються окремим файлом, поки читається текст
  const [loaded, setLoaded] = useState(null)
  useEffect(() => {
    let alive = true
    loadImages(chapter).then((images) => { if (alive && images) setLoaded(images) })
    return () => { alive = false }
  }, [chapter])
  const images = loaded ? { ...chapter.images, ...loaded } : chapter.images
  const resolveImage = (image) => image && ({ ...image, src: images?.[image.id] ?? image.src })
  const background = resolveImage(chapter.backgrounds?.[page])
  const readingItems = items.filter((item) => item.t !== 'scene')
  const question = items.find((item) => item.t === 'ask')?.choice
  const hasContext = readingItems[0]?.t !== 'ask'
  const showChoice = pending && (choicePage === page || !hasContext)
  const isLast = page === total - 1
  const isFinalChapter = Boolean(chapter.finale)
  const label = chapter.side ? 'Побічна стежка' : chapter.shelf ?? `Глава ${ORDINALS[n - 1] ?? n}`

  // памʼятаємо, де зупинилась
  useEffect(() => {
    patch((s) => ({
      pos: { ...s.pos, [slot]: page },
      ...(chapter.side ? {} : { lastRead: { ...s.lastRead, [storyId]: n } }),
    }))
  }, [page, pending, blocked, slot, total, patch])

  useLayoutEffect(() => {
    const el = scroller.current
    const picked = returnTo.current && Array.from(el?.querySelectorAll('[data-picked]') ?? [])
      .find((node) => node.dataset.picked === returnTo.current)
    if (picked) {
      picked.scrollIntoView({ block: 'start' })
      picked.focus({ preventScroll: true })
    } else if (landAtEnd.current && el) {
      el.scrollTop = el.scrollHeight
    } else {
      el?.scrollTo(0, 0)
    }
    landAtEnd.current = false
    returnTo.current = null
  }, [page, showChoice])

  // Главу пройдено, лише коли останню сторінку догорнуто до самого низу
  // (і на ній не лишилось ні вибору, ні невиграного бою).
  const canFinish = useRef(false)
  canFinish.current = page === total - 1 && !pending && !blocked && !showChoice
  const measure = useCallback((allowFinish = true) => {
    const el = scroller.current
    if (!el) return
    const left = el.scrollHeight - el.scrollTop - el.clientHeight
    setMore(left > 12)
    setCanUp(el.scrollTop > 12)
    if (allowFinish && canFinish.current && left <= 24) patch((s) => (s.done[slot] ? {} : { done: { ...s.done, [slot]: true } }))
  }, [patch, slot])
  useEffect(() => {
    measure(false) // сторінка ще проявляється: зараз тільки міряємо
    const t = setTimeout(measure, 700)
    window.addEventListener('resize', measure)
    return () => {
      clearTimeout(t)
      window.removeEventListener('resize', measure)
    }
  }, [measure, page, items.length, showChoice])

  const turn = useCallback(
    (dir) => {
      const el = scroller.current
      if (!el) return
      lastTurn.current = Date.now()
      if (!state.hintSeen) patch(() => ({ hintSeen: true }))
      if (showChoice) {
        if (dir < 0 && hasContext) setChoicePage(null)
        else if (dir < 0 && page > 0) {
          setChoicePage(null)
          setPage((p) => p - 1)
        } else {
          setNudge(true)
          setTimeout(() => setNudge(false), 450)
        }
        return
      }
      const step = el.clientHeight * 0.8
      if (dir > 0) {
        if (el.scrollHeight - el.scrollTop - el.clientHeight > 12) {
          el.scrollBy({ top: step, behavior: 'smooth' })
        } else if (pending) {
          setChoicePage(page)
        } else if (blocked) {
          setNudge(true)
          setTimeout(() => setNudge(false), 450)
        } else if (!isLast) {
          setChoicePage(null)
          setPage((p) => p + 1)
        }
      } else if (el.scrollTop > 12) {
        el.scrollBy({ top: -step, behavior: 'smooth' })
      } else if (page > 0) {
        setChoicePage(null)
        setPage((p) => p - 1)
      }
    },
    [pending, blocked, isLast, page, state.hintSeen, patch, showChoice, hasContext],
  )

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('dialog')) return
      if (e.key === ' ' && e.target.closest?.('button, a, input, textarea, select')) return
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

  // Прокрутка за край сторінки веде на сусідню: вгору на попередню, вниз на наступну.
  function onWheel(e) {
    const el = scroller.current
    if (!el || showChoice || e.ctrlKey) return
    const w = wheel.current
    const now = Date.now()
    if (now - w.at < 700) return
    const atTop = el.scrollTop <= 1
    const atEnd = el.scrollHeight - el.scrollTop - el.clientHeight <= 1
    if ((e.deltaY < 0 && atTop) || (e.deltaY > 0 && atEnd)) {
      // щойно докрутила до краю: це ще та сама прокрутка, сторінку не гортаємо
      if (!w.edge) w.edge = now
      if (now - w.edge < 300) return
      w.sum += e.deltaY
      if (Math.abs(w.sum) < 160) return
      w.sum = 0
      w.edge = 0
      w.at = now
      // інерція коліщатка не має одразу прокрутити нову сторінку
      el.style.overflowY = 'hidden'
      setTimeout(() => {
        el.style.overflowY = ''
      }, 500)
      if (e.deltaY < 0) {
        if (page > 0) {
          landAtEnd.current = true
          setChoicePage(null)
          setPage((p) => p - 1)
        }
      } else {
        turn(1)
      }
    } else {
      w.sum = 0
      w.edge = 0
    }
  }

  // На телефоні сторінку можна перегорнути й свайпом: справа наліво далі, зліва направо назад.
  const swipe = useRef(null)
  function onTouchStart(e) {
    const t = e.touches[0]
    swipe.current = e.touches.length === 1 && !e.target.closest('.fight-arena, dialog') ? { x: t.clientX, y: t.clientY, at: Date.now() } : null
  }
  function onTouchEnd(e) {
    const start = swipe.current
    swipe.current = null
    if (!start || window.visualViewport?.scale > 1.05) return // збільшила щипком: це не гортання
    const t = e.changedTouches[0]
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (Date.now() - start.at < 700 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) turn(dx < 0 ? 1 : -1)
  }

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
    returnTo.current = id
    setChoicePage(null)
    patch((s) => ({ choices: { ...s.choices, [id]: opt } }))
  }

  let firstPara = page === 0
  return (
    <div className="reader-screen h-screen-safe flex flex-col bg-paper" style={background?.src ? { '--reader-background': `url("${background.src}")` } : undefined}>
      <header className="reader-header shrink-0">
        <div className="reader-header-inner flex items-center gap-3 text-muted">
          <button type="button" onClick={showChoice && hasContext ? () => setChoicePage(null) : onExit} aria-label={showChoice && hasContext ? 'До тексту' : 'До вогнища'} className="-ml-2 p-2 text-xl leading-none">
            ←
          </button>
          <p className="flex-1 truncate text-center text-[0.7rem] tracking-[0.24em] uppercase">
            {/* у казки з полиці та сама назва стоїть над заголовком першої сторінки, двічі не пишемо */}
            {chapter.shelf && page === 0 && !showChoice ? '' : label}
          </p>
          <p className="w-10 text-right text-xs tabular-nums">
            {page + 1}/{total}
          </p>
        </div>
        <div className="reader-header-inner mt-1.5 flex gap-1" aria-hidden>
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
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          onScroll={measure}
          onWheel={onWheel}
          onPointerMove={(e) => {
            if (e.pointerType !== 'mouse') return
            if (e.target.closest('button, a, [data-no-turn]')) return setHover(0)
            const box = e.currentTarget.getBoundingClientRect()
            setHover((e.clientX - box.left) / box.width < 0.28 ? -1 : 1)
          }}
          onPointerLeave={() => setHover(0)}
          className={`absolute inset-0 overflow-y-auto overscroll-contain no-scrollbar select-none sm:select-text ${showChoice ? '' : 'px-6'}`}
        >
          {showChoice ? (
            <Choice choice={{ ...question, image: resolveImage(question.image) }} onPick={pick} nudge={nudge} />
          ) : (
          <article key={page} className={`prose-story reader-book mx-auto fade-in ${nudge ? 'shake' : ''}`}>
            {page === 0 && (
              <div className="reader-chapter-heading text-center">
                <p className="font-display text-sm tracking-[0.3em] uppercase text-ember">{label}</p>
                <h1 className="font-display font-semibold text-[2.3rem] leading-[1.05] mt-2 text-balance">
                  {tidy(chapter.title)}
                </h1>
                <span className="mt-5 mx-auto block h-px w-14 bg-ember-soft" />
              </div>
            )}

            {items.map((b, i) => {
              if (b.t === 'scene') return <StoryImage key={`scene-${i}`} image={resolveImage(b.image)} layout={b.layout} onLoad={measure} />
              if (b.t === 'ask') return (
                <div key={`ask-${b.choice.id}`} className="reader-choice-entry text-center" data-no-turn>
                  <button type="button" className="choice-enter" onClick={() => setChoicePage(page)}>Зробити вибір</button>
                </div>
              )
              if (b.t === 'loot') return <Loot key={`loot-${b.id}`} loot={b} taken={state.taken} onTake={(id, index, item) => patch((s) => (s.taken[`${id}:${index}`] ? {} : { taken: { ...s.taken, [`${id}:${index}`]: true }, bag: add(s.bag, item) }))} />
              if (b.t === 'fight') return <Fight key={`fight-${b.id}`} fight={b} image={resolveImage(b.image)} won={Boolean(state.won[b.id])} bag={state.bag}
                onDrink={(id) => patch((s) => ({ bag: add(s.bag, id, -1) }))}
                onWin={(fight) => patch((s) => (s.won[fight.id] ? {} : { won: { ...s.won, [fight.id]: true }, bag: fight.drop.reduce((bag, d) => add(bag, d.item, d.n), s.bag) }))} />
              if (b.t === 'riddle') return <Riddle key={`riddle-${b.id}`} riddle={b} solved={Boolean(state.won[b.id])} onSolve={(riddle) => patch((s) => (s.won[riddle.id] ? {} : { won: { ...s.won, [riddle.id]: true } }))} />
              if (b.t === 'gifts') return <Gifts key={`gifts-${b.id}`} gifts={b} taken={state.taken} onTake={(gifts, index) => patch((s) => {
                const taken = { ...s.taken, [`${gifts.id}:${index}`]: true }
                // останній подарунок відкриває сторінку далі
                const all = gifts.things.every((_, i) => taken[`${gifts.id}:${i}`])
                return { taken, ...(all ? { won: { ...s.won, [gifts.id]: true } } : {}) }
              })} />
              if (b.t === 'picked') return <Picked key={`picked-${b.id}`} id={b.id} label={b.label} />
              const first = firstPara
              firstPara = false
              return <Para key={i} block={b} first={first} />
            })}

            {isLast && !pending && !blocked && (
              <div className="reader-ending reader-break text-center fade-up" data-no-turn>
                <span className="reader-ending-mark" aria-hidden />
                {chapter.ending && <p className="!mt-6 italic text-ink-soft !text-base">{tidy(chapter.ending)}</p>}
                {branches.length > 0 && (
                  <div className="reader-branches">
                    <p>Звідси відходить побічна стежка. Вона необовʼязкова.</p>
                    {branches.map((branch) => (
                      <button key={branch.id} type="button" onClick={() => onBranch(branch.id)}>
                        <span aria-hidden>✦</span>{tidy(branch.title)}{branch.done ? ' · пройдено' : ''}
                      </button>
                    ))}
                  </div>
                )}
                <span className="reader-ending-slab">
                  <button type="button" onClick={isFinalChapter ? onFinale : onExit}>
                    {isFinalChapter ? 'Скласти слово' : 'До вогнища'}
                  </button>
                </span>
              </div>
            )}
          </article>
          )}
        </div>

        {!showChoice && <div className="reader-top-edge" aria-hidden />}
        {!showChoice && <div className={`reader-top-shade ${canUp ? 'is-visible' : ''}`} aria-hidden />}

        {/* підказки для миші, як на плеєрі: край екрана ледь світлішає і зʼявляється
            тонка стрілка. Це не кнопки, вони лише показують, куди поведе клік. */}
        {[-1, 1].map((dir) => {
          const can = dir < 0 ? page > 0 || canUp || showChoice : !showChoice && !(isLast && !more)
          const on = hover === dir && can
          return (
            <span
              key={dir}
              aria-hidden
              className={`pointer-events-none absolute inset-y-0 flex w-28 items-center transition-opacity duration-300 ${
                dir < 0 ? 'left-0 justify-start bg-gradient-to-r pl-5' : 'right-0 justify-end bg-gradient-to-l pr-5'
              } from-ink/[0.06] to-transparent ${on ? 'opacity-100' : 'opacity-0'}`}
            >
              <svg
                viewBox="0 0 24 64"
                className={`h-16 w-6 text-ink/35 transition-transform duration-300 ${on ? '' : dir < 0 ? 'translate-x-2' : '-translate-x-2'}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={dir < 0 ? 'M19 6L5 32l14 26' : 'M5 6l14 26L5 58'} />
              </svg>
            </span>
          )
        })}

        {!state.hintSeen && page === 0 && !showChoice && (
          <p className="pointer-events-none absolute inset-x-0 bottom-4 mx-auto w-fit rounded-full bg-paper/90 px-4 py-1.5 text-center text-xs text-muted shadow-sm fade-in">
            торкнись праворуч або проведи пальцем уліво, щоб гортати далі
          </p>
        )}
      </div>

    </div>
  )
}
