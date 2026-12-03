import { ITEMS } from '../lib/game.js'
import { tidy } from '../lib/text.js'

// Кімната з речами: кожну забирають тапом, і вона падає в торбу.
export default function Loot({ loot, taken, onTake }) {
  const left = loot.things.filter((_, i) => !taken[`${loot.id}:${i}`]).length
  return (
    <section className="loot" data-no-turn aria-label={loot.prompt || 'Речі'}>
      {loot.prompt && <p className="loot-prompt">{tidy(loot.prompt)}</p>}
      <div className="loot-things">
        {loot.things.map((thing, i) => {
          const gone = Boolean(taken[`${loot.id}:${i}`])
          const item = ITEMS[thing.item]
          return (
            <button key={i} type="button" className={`loot-thing ${gone ? 'is-taken' : ''}`} disabled={gone} onClick={() => onTake(loot.id, i, thing.item)}>
              <span className="loot-mark" aria-hidden>{item?.mark ?? '◆'}</span>
              <span>{tidy(thing.label)}</span>
              <small>{gone ? 'у торбі' : item?.name ?? thing.item}</small>
            </button>
          )
        })}
      </div>
      <p className="loot-note">{left ? 'Торкнись, щоб забрати' : 'Усе забрано'}</p>
    </section>
  )
}
