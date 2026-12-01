import { useEffect, useRef, useState } from 'react'
import Stone from './Stone.jsx'
import { ORDINALS } from '../lib/text.js'

const MESSAGES = {
  bad: 'Камінь мовчить. Перевір знаки.',
  ok: 'Чверть загорілась.',
  known: 'Ця чверть уже горить.',
  final: 'Усі чотири чверті разом.',
}

export default function Home({ chapters, state, unlock, open, reset }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const [shake, setShake] = useState(false)
  const [justLit, setJustLit] = useState(null)
  const timer = useRef(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  const lit = [1, 2, 3, 4].map((n) => Boolean(chapters[n]))
  const openCount = lit.filter(Boolean).length
  const finalOpen = Boolean(chapters[5])

  async function submit(e) {
    e.preventDefault()
    if (busy || !code.trim()) return
    setBusy(true)
    setMsg(null)
    const started = Date.now()
    const res = await unlock(code)
    // коротка пауза, щоб відповідь каменя не була миттєвою
    await new Promise((r) => setTimeout(r, Math.max(0, 650 - (Date.now() - started))))
    setBusy(false)
    if (res.status === 'bad') {
      setMsg({ kind: 'bad', text: MESSAGES.bad })
      setShake(true)
      setTimeout(() => setShake(false), 450)
      return
    }
    setCode('')
    document.activeElement?.blur()
    setJustLit(res.number)
    setMsg({ kind: 'ok', text: MESSAGES[res.status] })
    timer.current = setTimeout(() => open(res.number), res.status === 'ok' ? 1700 : 900)
  }

  const rows = [1, 2, 3, 4, ...(finalOpen ? [5] : [])]

  return (
    <main className="min-h-screen-safe mx-auto max-w-md px-6 pt-10 pb-8 flex flex-col">
      <header className="text-center fade-in">
        <p className="font-display text-[0.8rem] tracking-[0.34em] uppercase text-muted">Ярон і Карвен</p>
        <h1 className="font-display font-semibold text-[2.9rem] leading-none mt-2 text-ink">Слово Вогнища</h1>
      </header>

      <div className="mx-auto mt-7 w-[min(64vw,15rem)] aspect-square fade-in">
        <Stone lit={lit} finalOpen={finalOpen} justLit={justLit} onPick={open} />
      </div>

      <p className="mt-6 text-center text-[0.95rem] leading-relaxed text-ink-soft min-h-[3em]">
        {openCount === 0 && <>Історія на чотири чверті. Кожну відкривають вісім&nbsp;знаків.</>}
        {openCount > 0 && openCount < 4 && <>Горить {openCount} з&nbsp;4. Наступна чверть чекає на свої знаки.</>}
        {openCount === 4 && !finalOpen && <>Усі чотири чверті горять.</>}
        {finalOpen && <>Усі чотири чверті горять. Слово можна сказати.</>}
      </p>

      <form onSubmit={submit} className={`mt-4 ${shake ? 'shake' : ''}`}>
        <label className="flex items-center gap-2 rounded-2xl border border-line bg-white/70 px-4 py-3 shadow-[0_1px_0_rgba(0,0,0,0.02)] focus-within:border-ember transition-colors">
          <span className="font-display text-2xl text-muted select-none" aria-hidden>
            #
          </span>
          <input
            value={code}
            onChange={(e) => {
              setCode(e.target.value)
              setMsg(null)
            }}
            aria-label="Код глави"
            placeholder="вісім знаків"
            autoCapitalize="characters"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            maxLength={16}
            className="min-w-0 flex-1 bg-transparent outline-none font-display font-semibold text-2xl tracking-[0.22em] uppercase placeholder:normal-case placeholder:tracking-normal placeholder:font-medium placeholder:text-[1.15rem] placeholder:text-muted/70"
          />
          <button
            type="submit"
            disabled={busy || !code.trim()}
            className="shrink-0 rounded-xl bg-ember px-4 py-2 text-[0.95rem] text-white disabled:opacity-35 transition-opacity active:scale-[0.97]"
          >
            {busy ? 'Слухає…' : 'Відкрити'}
          </button>
        </label>
        <p
          role="status"
          className={`mt-2 h-5 text-center text-sm ${msg?.kind === 'bad' ? 'text-ember-deep' : 'text-ember'}`}
        >
          {msg?.text}
        </p>
      </form>

      <ol className="mt-3 divide-y divide-line border-y border-line">
        {rows.map((n) => {
          const ch = chapters[n]
          const pos = state.pos[n] ?? 0
          const done = state.done[n]
          return (
            <li key={n} className={n === 5 ? 'fade-up' : ''}>
              <button
                type="button"
                disabled={!ch}
                onClick={() => open(n)}
                className="w-full flex items-center gap-4 py-3.5 text-left disabled:cursor-default group"
              >
                <span
                  className={`font-display text-2xl w-6 text-center ${ch ? 'text-ember' : 'text-frost-deep'}`}
                  aria-hidden
                >
                  {['I', 'II', 'III', 'IV', 'V'][n - 1]}
                </span>
                <span className="flex-1 min-w-0">
                  <span className={`block text-[0.72rem] tracking-[0.18em] uppercase ${ch ? 'text-muted' : 'text-frost-deep'}`}>
                    Глава {ORDINALS[n - 1]}
                  </span>
                  <span className={`block font-display text-[1.35rem] leading-tight ${ch ? 'text-ink' : 'text-frost-deep italic'}`}>
                    {ch ? ch.title : 'під памороззю'}
                  </span>
                </span>
                {ch && (
                  <span className="text-xs text-muted shrink-0">
                    {done ? 'прочитано' : pos > 0 ? `${pos + 1} з ${ch.pages.length}` : 'читати'}
                    <span className="ml-1.5 text-ember" aria-hidden>
                      →
                    </span>
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ol>

      <footer className="mt-auto pt-8 text-center">
        {openCount > 0 && (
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
    </main>
  )
}
