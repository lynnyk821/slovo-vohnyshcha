import { useEffect, useRef } from 'react'
import { tidy } from '../lib/text.js'
import { GLYPHS } from './Stone.jsx'

export default function Choice({ choice, onPick, nudge }) {
  const heading = useRef(null)

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [choice.id])

  return (
    <section className={`choice-scene fade-in ${nudge ? 'shake' : ''}`} data-no-turn aria-labelledby={`choice-${choice.id}`}>
      {choice.image && (
        <figure className="choice-scene-art">
          {choice.image.src
            ? <img src={choice.image.src} alt={choice.image.alt} width="1200" height="800" decoding="async" />
            : <span className="image-loading" role="img" aria-label={choice.image.alt} />}
        </figure>
      )}
      <div className="choice-scene-body">
        <p className="choice-eyebrow">Твій вибір</p>
        <h1 ref={heading} id={`choice-${choice.id}`} tabIndex={-1} className="choice-question">
          {tidy(choice.prompt)}
        </h1>
        <div className="choice-options">
          {choice.options.map((option, index) => (
            <span key={option.id} className="choice-plank" data-cut={index % 3}>
              <button type="button" className="choice-option" onClick={() => onPick(choice.id, option.id)}>
                <svg className="choice-option-mark" viewBox="-2 -2 12 18" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
                  <path d={GLYPHS[(index * 5 + choice.id.length) % GLYPHS.length]} />
                </svg>
                <span>{tidy(option.label)}</span>
              </button>
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
