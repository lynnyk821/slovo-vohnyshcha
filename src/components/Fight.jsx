import { useEffect, useRef, useState } from 'react'
import { ITEMS } from '../lib/game.js'
import { tidy } from '../lib/text.js'

const POTIONS = ['swallow', 'thunder', 'cat']

// Бій тапами: на потворі на мить відкривається слабке місце. Встигла торкнутись — удар.
// Не встигла або промахнулась — удар пропущено. Програш починає бій спочатку.
export default function Fight({ fight, image, won, bag, onDrink, onWin }) {
  const art = image?.src ? { backgroundImage: `url("${image.src}")` } : undefined
  const [phase, setPhase] = useState(won ? 'won' : 'ready')
  const [drunk, setDrunk] = useState([])
  const [hp, setHp] = useState(fight.hp)
  const [lives, setLives] = useState(fight.lives)
  const [spot, setSpot] = useState(null)
  const [flash, setFlash] = useState('')
  const timer = useRef(null)
  const has = (id) => drunk.includes(id)
  const window_ = fight.speed * (has('cat') ? 1.6 : 1)

  useEffect(() => () => clearTimeout(timer.current), [])
  // поки триває бій, грає бойова музика
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('slovo:fight', { detail: phase === 'fight' }))
    return () => window.dispatchEvent(new CustomEvent('slovo:fight', { detail: false }))
  }, [phase])

  function next() {
    clearTimeout(timer.current)
    setSpot(null)
    timer.current = setTimeout(() => {
      setSpot({ x: 12 + Math.random() * 76, y: 14 + Math.random() * 70, at: Date.now() })
      timer.current = setTimeout(() => miss(), window_)
    }, 350 + Math.random() * 500)
  }

  function start() {
    setHp(fight.hp)
    setLives(fight.lives + (has('swallow') ? 2 : 0))
    setPhase('fight')
    next()
  }

  function miss() {
    setFlash('hurt')
    setTimeout(() => setFlash(''), 260)
    setLives((n) => {
      if (n - 1 <= 0) { clearTimeout(timer.current); setSpot(null); setPhase('lost'); setDrunk([]); return 0 }
      next()
      return n - 1
    })
  }

  function hit(e) {
    e.stopPropagation()
    setFlash('hit')
    setTimeout(() => setFlash(''), 200)
    const left = hp - (has('thunder') ? 2 : 1)
    setHp(Math.max(0, left))
    if (left <= 0) { clearTimeout(timer.current); setSpot(null); setPhase('won'); onWin(fight) } else next()
  }

  if (phase === 'won') {
    return (
      <section className="fight is-won" data-no-turn>
        <p className="fight-name">{tidy(fight.name)}</p>
        <p className="fight-note">Переможено.{fight.drop.length > 0 && ` У торбі: ${fight.drop.map((d) => `${ITEMS[d.item]?.name ?? d.item}${d.n > 1 ? ` ×${d.n}` : ''}`).join(', ')}.`}</p>
      </section>
    )
  }

  if (phase !== 'fight') {
    const ready = POTIONS.filter((id) => (bag[id] ?? 0) > 0 || has(id))
    return (
      <section className={`fight ${fight.boss ? 'is-boss' : ''}`} data-no-turn>
        <p className="fight-eyebrow">{fight.boss ? 'Бій із босом' : 'Сутичка'}</p>
        <p className="fight-name">{tidy(fight.name)}</p>
        {art && <div className="fight-portrait" style={art} role="img" aria-label={image.alt} />}
        <p className="fight-note">{phase === 'lost' ? 'Цього разу не вийшло. Випиті зілля згоріли.' : 'Торкайся слабкого місця, щойно воно блисне. Не встигнеш — пропустиш удар.'}</p>
        {ready.length > 0 && <div className="fight-potions">
          {ready.map((id) => (
            <button key={id} type="button" disabled={has(id)} className={has(id) ? 'is-drunk' : ''} onClick={() => { onDrink(id); setDrunk((d) => [...d, id]) }}>
              <span aria-hidden>{ITEMS[id].mark}</span> {ITEMS[id].name}{has(id) ? ' · випито' : ` ×${bag[id]}`}<small>{ITEMS[id].effect}</small>
            </button>
          ))}
        </div>}
        {ready.length === 0 && fight.boss && <p className="fight-hint">Зілля зі столу алхіміка тут дуже стали б у пригоді.</p>}
        <span className="reader-ending-slab"><button type="button" onClick={start}>{phase === 'lost' ? 'Ще раз' : 'До бою'}</button></span>
      </section>
    )
  }

  return (
    <section className={`fight is-live ${fight.boss ? 'is-boss' : ''}`} data-no-turn>
      <div className="fight-bars">
        <span className="fight-foe" aria-label={`Сили потвори: ${hp} з ${fight.hp}`}><i style={{ width: `${(hp / fight.hp) * 100}%` }} /></span>
        <span className="fight-lives" aria-label={`Можна пропустити ще ${lives}`}>{Array.from({ length: lives }, (_, i) => <b key={i}>♥</b>)}</span>
      </div>
      <div className={`fight-arena ${art ? 'has-art' : ''} ${flash ? `is-${flash}` : ''}`} style={art} onClick={() => spot && miss()}>
        {!art && <span className="fight-shade" aria-hidden>{tidy(fight.name)}</span>}
        {spot && <button key={spot.at} type="button" className="fight-spot" style={{ left: `${spot.x}%`, top: `${spot.y}%`, animationDuration: `${window_}ms` }} onClick={hit} aria-label="Слабке місце" />}
      </div>
    </section>
  )
}
