import { useLayoutEffect, useRef, useState } from 'react'
import { tidy } from '../lib/text.js'
import { roman } from '../lib/journey.js'
import { GLYPHS } from './Stone.jsx'

const STEP = 170
// стабільний «випадок» з ідентифікатора: бічні стежки щоразу лягають однаково, але нерівно
const chance = (id, salt) => {
  let h = 2166136261
  for (const c of `${id}/${salt}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return ((h >>> 0) % 1000) / 1000
}
const between = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * (3 * t * t - 2 * t * t * t) })
const link = (a, b) => `M${a.x} ${a.y}C${a.x + (b.x - a.x) / 3} ${a.y},${b.x - (b.x - a.x) / 3} ${b.y},${b.x} ${b.y}`

function Lock() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden><path d="M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5zM12 14v3" /></svg>
}

export default function Trail({ storyId, count, chapters, previews = [], trail = [], sides = {}, state, progress, onOpen }) {
  const scroller = useRef(null)
  const [height, setHeight] = useState(300)
  const high = Math.max(65, Math.min(100, height * 0.3))
  const low = Math.max(high + 38, height - 145)
  // Стежка нерівна: відстань до глави (gap, у кроках) і висота (y, 0 вгорі … 1 внизу)
  // беруться з опису історії. Без опису глави йдуть рівним зигзагом.
  let reach = 80 - STEP
  const nodes = Array.from({ length: count + 1 }, (_, index) => {
    const spot = trail[index] ?? {}
    reach += STEP * (index ? Math.max(0.85, spot.gap ?? 1) : 1)
    return { n: index + 1, x: reach, y: high + (low - high) * Math.max(0, Math.min(1, spot.y ?? index % 2)) }
  })
  const resume = nodes.find(({ n }) => n === progress?.number)
  const focusX = resume?.x ?? nodes[0].x
  const width = nodes.at(-1).x + 80
  // Побічні глави: видно лише ті, до яких уже можна піти (основну главу дочитано,
  // попередню побічну теж). Стають збоку від своєї глави, на її висоті, де стежка відходить.
  const taken = {}
  // Решта стоять безіменними уламками: видно, що стежка є, але не видно куди.
  const extras = Object.entries(sides).filter(([, side]) => side.after >= 1 && side.after <= count).map(([id, side]) => {
    const opened = chapters[id]
    const ch = { after: side.after, title: '', ...opened }
    const open = Boolean(opened && state.done[`${storyId}:${ch.after}`] && (!ch.needs || state.done[`${storyId}:${ch.needs}`]))
    const origin = nodes[ch.after - 1]
    const turn = taken[ch.after] = (taken[ch.after] ?? 0) + 1
    // вільне місце є навпроти: під верхніми главами і над нижніми
    const dir = origin.y < (high + low) / 2 ? 1 : -1
    const lean = (turn % 2 ? 1 : -1) * (chance(id, 'side') < 0.5 ? 1 : -1)
    const x = Math.max(60, Math.min(width - 60, origin.x + lean * (22 + chance(id, 'x') * 46)))
    const y = origin.y + dir * (low - high) * (0.56 + chance(id, 'y') * 0.16) - (dir < 0 ? 22 : 0)
    const bend = (chance(id, 'bend') - 0.5) * 70
    return { id, open, title: open ? tidy(ch.title) : '', origin, x, y, tilt: (chance(id, 'tilt') - 0.5) * 14, glyph: Math.floor(chance(id, 'glyph') * GLYPHS.length),
      path: `M${origin.x} ${origin.y}Q${(origin.x + x) / 2 + bend} ${(origin.y + y) / 2} ${x} ${y}`,
      done: Boolean(state.done[`${storyId}:${id}`]), fresh: open && !Object.hasOwn(state.pos, `${storyId}:${id}`) }
  })

  useLayoutEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = Math.max(0, focusX - el.clientWidth / 2)
  }, [focusX])

  useLayoutEffect(() => {
    const el = scroller.current
    const observer = new ResizeObserver(() => setHeight(Math.max(200, el.clientHeight)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="journey">
      <div ref={scroller} onWheel={(e) => { if (!e.deltaX) e.currentTarget.scrollLeft += e.deltaY }} className="journey-scroll" aria-label="Стежка глав" tabIndex={0}>
        <div className="journey-map" style={{ width, height }}>
          <svg className="journey-links" viewBox={`0 0 ${width} ${height}`} aria-hidden>
            {nodes.slice(0, -1).map((node, i) => <path key={node.n} d={link(node, nodes[i + 1])} className={state.done[`${storyId}:${node.n}`] ? 'journey-link-read' : ''} />)}
            {extras.map((branch) => <path key={branch.id} d={branch.path} className={`journey-branch-link ${branch.open ? '' : 'is-hidden'}`} />)}
          </svg>
          <ol className="journey-nodes">
            {nodes.map(({ n, x, y }) => {
              const chapter = chapters[n]
              const cover = chapter?.cover && chapter.images?.[chapter.cover.id]
              const image = cover || previews[n - 1]
              const done = Boolean(state.done[`${storyId}:${n}`])
              const final = n === count + 1
              const label = chapter ? tidy(chapter.title) : final ? 'Фінал' : `Глава ${roman(n)}`
              return (
                <li key={n} className={`journey-node ${chapter ? 'is-open' : 'is-locked'} ${resume?.n === n ? 'is-current' : ''}`} style={{ left: x - 64, top: y - 41 }}>
                  <button type="button" className="journey-chapter" disabled={!chapter} onClick={() => onOpen(n)} aria-label={chapter ? `Відкрити: ${label}` : `${label}, закрито`} aria-current={resume?.n === n ? 'step' : undefined}>
                    <span className="journey-art"><span className="journey-frame" data-shape={(n - 1) % 5}>
                      {image ? <img src={image} alt={cover ? chapter.cover.alt : ''} width="320" height="210" decoding="async" /> : <span className={`journey-cover-empty ${chapter ? 'is-revealed' : ''}`}>{chapter ? roman(n) : null}</span>}
                      {!chapter && <span className="journey-lock"><Lock /></span>}
                      <span className="journey-number">{roman(n)}</span>
                      {done && <span className="journey-complete" aria-label="прочитано">✓</span>}
                    </span></span>
                    <span className="journey-title">{label}</span>
                    {resume?.n === n && !done ? <span className="journey-caption journey-saved" aria-label={`Місце читання: глава ${roman(n)}, сторінка ${progress.pos + 1}`}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d="M18 3H6v18l6-4 6 4V3Z" /></svg>Твоє місце</span> : chapter && <span className="journey-caption">{done ? 'прочитано' : 'відкрито'}</span>}
                  </button>
                </li>
              )
            })}
          </ol>
          {extras.map((branch) => (
            <button key={branch.id} type="button" disabled={!branch.open} className={`journey-extra ${branch.open ? '' : 'is-hidden'} ${branch.done ? 'is-done' : ''} ${branch.fresh ? 'is-fresh' : ''}`} style={{ left: branch.x - 65, top: branch.y - 31 }} onClick={() => onOpen(branch.id)} aria-label={branch.open ? `Побічна стежка: ${branch.title}` : 'Побічна стежка, ще закрита'}>
              <span className="journey-extra-shard" style={{ transform: `rotate(${branch.tilt}deg)` }}>
                {branch.open ? <svg viewBox="-2 -2 12 18" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden><path d={GLYPHS[branch.glyph]} /></svg> : <b aria-hidden>?</b>}
                {branch.done && <i aria-hidden>✓</i>}
              </span>
              {branch.open && <span className="journey-extra-title">{branch.title}</span>}
            </button>
          ))}
        </div>
      </div>
      <p className="journey-hint">стежку можна гортати вбік</p>
    </div>
  )
}
