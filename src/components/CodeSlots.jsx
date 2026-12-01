import { useEffect, useRef, useState } from 'react'
import { GLYPHS } from './Stone.jsx'
import { normalizeCode } from '../lib/crypto.js'
import CarvedLetter from './CarvedLetter.jsx'

const LENGTH = 8

// Вісім комірок із рунами, яких ще не прочитано. Літера, яку вона вводить,
// стає на місце руни. Восьма літера відправляє код сама, кнопки немає.
export default function CodeSlots({ onSubmit, busy, status, stamp }) {
  const [code, setCode] = useState('')
  const [focused, setFocused] = useState(false)
  const input = useRef(null)

  // Після відповіді комірки очищаються.
  useEffect(() => {
    if (!status) return
    const t = setTimeout(() => setCode(''), status === 'bad' ? 650 : 800)
    if (status !== 'bad') input.current?.blur()
    return () => clearTimeout(t)
  }, [status, stamp])

  function change(e) {
    if (busy) return
    const next = normalizeCode(e.target.value).slice(0, LENGTH)
    setCode(next)
    if (next.length === LENGTH && next !== code) onSubmit(next)
  }

  return (
    <div className={`rune-tablet mx-auto w-fit ${status === 'bad' ? 'shake' : ''}`}>
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!busy && code.length >= 4) onSubmit(code)
      }}
      className="rune-code relative"
    >
      <div className="flex items-end gap-[6px]" aria-hidden>
        {Array.from({ length: LENGTH }, (_, i) => {
          const ch = code[i]
          const active = focused && !busy && i === Math.min(code.length, LENGTH - 1)
          return (
            <span
              key={i}
              data-active={active}
              data-filled={Boolean(ch)}
              className={`rune-slot ${busy ? 'slot-listen' : ''}`}
              style={busy ? { animationDelay: `${i * 70}ms` } : undefined}
            >
              {ch ? (
                <CarvedLetter key={ch} value={ch} bad={status === 'bad'} />
              ) : (
                <svg viewBox="-2 -2 12 18" className="rune-placeholder h-7" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="butt" strokeLinejoin="miter">
                  <path d={GLYPHS[(i * 3 + 1) % GLYPHS.length]} />
                </svg>
              )}
            </span>
          )
        })}
      </div>
      {/* справжнє поле лежить поверх комірок і невидиме */}
      <input
        id="chapter-code"
        ref={input}
        value={code}
        onChange={change}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        aria-label="Вісім рун"
        autoCapitalize="characters"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="go"
        maxLength={24}
        className="absolute inset-0 h-full w-full cursor-text opacity-0 text-base"
      />
    </form>
    </div>
  )
}
