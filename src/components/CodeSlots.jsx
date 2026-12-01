import { useEffect, useRef, useState } from 'react'
import { GLYPHS } from './Stone.jsx'
import { normalizeCode } from '../lib/crypto.js'

const LENGTH = 8

// Вісім комірок, у яких знаки ще не прочитані. Літера, яку вона вводить,
// стає на місце знака. Восьма літера відправляє код сама, кнопки немає.
export default function CodeSlots({ onSubmit, busy, status, stamp }) {
  const [code, setCode] = useState('')
  const [focused, setFocused] = useState(false)
  const input = useRef(null)

  // після відповіді каменя комірки очищаються
  useEffect(() => {
    if (!status) return
    const t = setTimeout(() => setCode(''), status === 'bad' ? 650 : 250)
    if (status !== 'bad') input.current?.blur()
    return () => clearTimeout(t)
  }, [status, stamp])

  function change(e) {
    if (busy) return
    const next = normalizeCode(e.target.value).slice(0, LENGTH)
    setCode(next)
    if (next.length === LENGTH && next !== code) onSubmit(next)
  }

  const tone = status === 'bad' ? 'text-ember-deep' : 'text-ink'

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!busy && code.length >= 4) onSubmit(code)
      }}
      className={`relative mx-auto w-fit ${status === 'bad' ? 'shake' : ''}`}
    >
      <div className="flex items-end gap-[5px]" aria-hidden>
        <span className="mr-0.5 pb-1.5 font-display text-xl text-muted/60 select-none">#</span>
        {Array.from({ length: LENGTH }, (_, i) => {
          const ch = code[i]
          const active = focused && !busy && i === Math.min(code.length, LENGTH - 1)
          return (
            <span
              key={i}
              className={`relative grid h-10 w-[1.85rem] place-items-center rounded-[5px] border-b-2 bg-paper-deep/70 shadow-[inset_0_1px_2px_rgba(90,70,40,0.10)] transition-colors duration-300 ${
                ch ? 'border-ember' : active ? 'border-ember/70' : 'border-line'
              } ${busy ? 'slot-listen' : ''}`}
              style={busy ? { animationDelay: `${i * 70}ms` } : undefined}
            >
              {ch ? (
                <span className={`font-display font-semibold text-[1.45rem] leading-none ${tone}`}>{ch}</span>
              ) : (
                <svg viewBox="-1 -1 10 16" className={`h-4 ${active ? 'text-ember/60 caret-blink' : 'text-frost-deep/70'}`} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d={GLYPHS[(i * 3 + 1) % GLYPHS.length]} />
                </svg>
              )}
            </span>
          )
        })}
      </div>
      {/* справжнє поле лежить поверх комірок і невидиме */}
      <input
        ref={input}
        value={code}
        onChange={change}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        aria-label="Вісім знаків"
        autoCapitalize="characters"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="go"
        maxLength={24}
        className="absolute inset-0 h-full w-full cursor-text opacity-0 text-base"
      />
    </form>
  )
}
