import { useState } from 'react'
import { tidy } from '../lib/text.js'

// Подарунки, які треба прийняти: кожен тапом, і кожен щось відповідає.
// Сторінка не гортається далі, поки не прийнято всі.
export default function Gifts({ gifts, taken, onTake }) {
  const [reply, setReply] = useState('')
  const left = gifts.things.filter((_, i) => !taken[`${gifts.id}:${i}`]).length
  return (
    <section className="loot" data-no-turn aria-label={gifts.prompt || 'Подарунки'}>
      {gifts.prompt && <p className="loot-prompt">{tidy(gifts.prompt)}</p>}
      <div className="loot-things">
        {gifts.things.map((thing, i) => {
          const done = Boolean(taken[`${gifts.id}:${i}`])
          return (
            <button key={i} type="button" className={`loot-thing ${done ? 'is-taken' : ''}`} disabled={done} onClick={() => { setReply(thing.reply); onTake(gifts, i) }}>
              <span className="loot-mark" aria-hidden>{done ? '✓' : '❄'}</span>
              <span>{tidy(thing.label)}</span>
            </button>
          )
        })}
      </div>
      <p className="loot-note" role="status">{reply ? tidy(reply) : left ? 'Торкнись кожного' : 'Усе прийнято'}</p>
    </section>
  )
}
