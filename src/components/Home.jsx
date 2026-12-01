import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Stone, { GLYPHS } from './Stone.jsx'
import CodeSlots from './CodeSlots.jsx'
import Trail from './Trail.jsx'
import { STORIES } from '../stories.js'

const MESSAGES = {
  bad: 'Камінь мовчить. Перевір знаки.',
  ok: 'Загорілось.',
  known: 'Це вже горить.',
}

// Запечатана історія: суцільний камінь без жодної тріщини.
function Seal() {
  return (
    <svg viewBox="0 0 220 220" className="h-full w-full" role="img" aria-label="Запечатана історія">
      <defs>
        <radialGradient id="seal-cold" cx="50%" cy="45%" r="55%">
          <stop offset="0.2" stopColor="#f4f6f5" />
          <stop offset="1" stopColor="#d3dde1" />
        </radialGradient>
        <filter id="seal-chisel" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="11" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="5" />
        </filter>
      </defs>
      <circle cx="110" cy="110" r="94" fill="url(#seal-cold)" stroke="#bccad0" strokeWidth="1.2" filter="url(#seal-chisel)" />
      <circle cx="110" cy="110" r="46" fill="none" stroke="#c3d0d5" strokeWidth="1" strokeDasharray="2 5" />
      {Array.from({ length: 16 }, (_, k) => {
        const a = (k * 360) / 16
        const r = (a * Math.PI) / 180
        return (
          <path
            key={k}
            d={GLYPHS[(k * 3) % GLYPHS.length]}
            transform={`translate(${110 + 70 * Math.cos(r)} ${110 + 70 * Math.sin(r)}) rotate(${a + 90}) scale(0.62) translate(-4 -7)`}
            fill="none"
            stroke="#b3c1c8"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.75"
          />
        )
      })}
      <g stroke="#b3c1c8" strokeWidth="1.6" strokeLinecap="round" fill="none">
        {[0, 60, 120].map((a) => (
          <g key={a} transform={`rotate(${a} 110 110)`}>
            <path d="M110 92V128M110 98l-5-5M110 98l5-5M110 122l-5 5M110 122l5 5" />
          </g>
        ))}
      </g>
    </svg>
  )
}

function StoryPage({ story, data, chapters, state, unlock, open, reset, showReset }) {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const [justLit, setJustLit] = useState(null)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  const count = data?.count ?? 0
  const lit = Array.from({ length: count }, (_, i) => Boolean(chapters[i + 1]))
  const openCount = lit.filter(Boolean).length
  const finalOpen = Boolean(chapters[count + 1])

  async function submit(code) {
    if (busy) return
    setBusy(true)
    setMsg(null)
    const started = Date.now()
    const res = await unlock(code)
    // коротка пауза, щоб відповідь каменя не була миттєвою
    await new Promise((r) => setTimeout(r, Math.max(0, 700 - (Date.now() - started))))
    setBusy(false)
    setMsg({ status: res.status, text: MESSAGES[res.status], at: Date.now() })
    if (res.status === 'bad') return
    if (res.sid === story.id) setJustLit(res.number)
    timer.current = setTimeout(() => open(res.sid, res.number), res.status === 'ok' ? 1700 : 900)
  }

  let line = story.intro
  if (!story.sealed && openCount > 0) {
    line = finalOpen
      ? 'Усі чверті горять. Слово можна сказати.'
      : openCount === count
        ? 'Усі чверті горять.'
        : `Горить ${openCount} з ${count}. Наступна чверть чекає на свої знаки.`
  }

  return (
    <section className="h-full w-full shrink-0 overflow-y-auto no-scrollbar">
      <div className="mx-auto flex min-h-full max-w-md flex-col px-6 pt-10 pb-24">
        <h1 className="text-center font-display text-[2.9rem] font-semibold leading-none text-ink fade-in">{story.title}</h1>

        <div className="mx-auto mt-7 aspect-square w-[min(58vw,13.5rem)] fade-in">
          {story.emblem === 'stone' ? (
            <Stone lit={lit} finalOpen={finalOpen} justLit={justLit} onPick={(n) => open(story.id, n === 5 ? count + 1 : n)} />
          ) : (
            <Seal />
          )}
        </div>

        <p className="mx-auto mt-6 min-h-[3em] max-w-[19rem] text-center text-[0.95rem] leading-relaxed text-ink-soft">{line}</p>

        <div className="mt-3">
          <CodeSlots onSubmit={submit} busy={busy} status={msg?.status} stamp={msg?.at} />
          <p role="status" className={`mt-2.5 h-5 text-center text-[0.8rem] ${msg ? (msg.status === 'bad' ? 'text-ember-deep' : 'text-ember') : 'text-muted/80'}`}>
            {busy ? 'камінь слухає…' : (msg?.text ?? 'вісім знаків')}
          </p>
        </div>

        {!story.sealed && (
          <Trail storyId={story.id} count={count} chapters={chapters} state={state} onOpen={(n) => open(story.id, n)} />
        )}

        <footer className="mt-auto pt-8 text-center">
          {showReset && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Забути на цьому пристрої відкриті глави й вибори? Коди доведеться ввести ще раз.')) reset()
              }}
              className="text-xs text-muted/70 underline decoration-dotted underline-offset-4"
            >
              почати спочатку
            </button>
          )}
        </footer>
      </div>
    </section>
  )
}

export default function Home({ vault, chapters, state, unlock, open, reset, current }) {
  const shelf = useRef(null)
  const stories = STORIES.filter((s) => {
    if (s.sealed) return true
    if (!vault.stories[s.id]) return false
    return !s.hidden || Object.keys(chapters[s.id] ?? {}).length > 0
  })
  const start = Math.max(0, stories.findIndex((s) => s.id === current))
  const [active, setActive] = useState(start)
  const anyOpen = Object.keys(state.keys).length > 0

  useLayoutEffect(() => {
    const el = shelf.current
    if (el) el.scrollLeft = start * el.clientWidth
    setActive(start)
  }, [start])

  function onScroll() {
    const el = shelf.current
    if (el) setActive(Math.round(el.scrollLeft / el.clientWidth))
  }

  function jump(i) {
    const el = shelf.current
    el?.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' })
  }

  return (
    <main className="h-screen-safe relative overflow-hidden">
      <div ref={shelf} onScroll={onScroll} className="snap-shelf no-scrollbar flex h-full overflow-x-auto overflow-y-hidden">
        {stories.map((s) => (
          <StoryPage
            key={s.id}
            story={s}
            data={vault.stories[s.id]}
            chapters={chapters[s.id] ?? {}}
            state={state}
            unlock={unlock}
            open={open}
            reset={reset}
            showReset={anyOpen && !s.sealed}
          />
        ))}
      </div>

      {stories.length > 1 && (
        <nav
          aria-label="Історії"
          className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full border border-line bg-paper/85 px-2.5 py-1.5 shadow-[0_4px_18px_rgba(120,90,50,0.12)] backdrop-blur"
        >
          {stories.map((s, i) => (
            <button key={s.id} type="button" onClick={() => jump(i)} aria-label={s.title} aria-current={i === active} className="grid h-6 w-6 place-items-center">
              <span
                className={`rounded-full transition-all duration-300 ${
                  i === active ? 'h-2.5 w-2.5 bg-ember shadow-[0_0_8px_rgba(246,193,119,0.9)]' : 'h-1.5 w-1.5 bg-frost-deep'
                }`}
              />
            </button>
          ))}
        </nav>
      )}
    </main>
  )
}
