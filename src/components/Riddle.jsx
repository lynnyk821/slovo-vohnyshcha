import { useMemo, useState } from 'react'
import { tidy } from '../lib/text.js'

// Бос, якого не взяти мечем: він загадує, і далі не пустить, поки не відгадано.
// Хибна відповідь відпадає, а він на неї відповідає.
export default function Riddle({ riddle, solved, onSolve }) {
  const answers = useMemo(() => [...riddle.things].sort(() => Math.random() - 0.5), [riddle])
  const [wrong, setWrong] = useState([])
  const [taunt, setTaunt] = useState('')
  const right = riddle.things.find((answer) => answer.ok)

  function pick(answer) {
    if (answer.ok) return onSolve(riddle)
    setWrong((list) => [...list, answer.label])
    setTaunt(answer.taunt || 'Ні.')
  }

  return (
    <section className={`riddle ${solved ? 'is-solved' : ''}`} data-no-turn aria-label="Загадка">
      <p className="fight-eyebrow">Загадка</p>
      <p className="riddle-text">{tidy(riddle.prompt)}</p>
      {solved ? <p className="riddle-answer">{tidy(right.label)}</p> : <>
        <div className="riddle-answers">
          {answers.map((answer) => (
            <button key={answer.label} type="button" disabled={wrong.includes(answer.label)} onClick={() => pick(answer)}>{tidy(answer.label)}</button>
          ))}
        </div>
        <p className="riddle-taunt" role="status">{taunt ? tidy(taunt) : '\u00a0'}</p>
      </>}
    </section>
  )
}
