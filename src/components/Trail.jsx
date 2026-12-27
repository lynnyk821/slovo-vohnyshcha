import { useLayoutEffect, useRef, useState } from 'react'
import { tidy } from '../lib/text.js'
import { roman } from '../lib/journey.js'
import { GLYPHS } from './Stone.jsx'
import TrailPaths from './TrailPaths.jsx'
import { chance } from '../lib/trail.js'

const STEP = 200
// Мапа розкладається в сталих «намальованих» розмірах, а під екран масштабується цілком.
// Так обкладинки, стежки й підписи не зʼїжджаються ні на малому екрані, ні при збільшенні сторінки.
const DESIGN = 450
// На телефоні, що стоїть вертикально, стежка йде згори вниз і гортається вниз.
// Усе рахується в тих самих осях: x «вздовж стежки», y «поперек», а на екран лягає з поміняними осями.
const portrait = () => window.innerWidth < 700 && window.innerHeight > window.innerWidth
const LAYOUT = {
  across: { step: STEP, cross: DESIGN, high: 78, low: DESIGN - 150, end: 95, edge: [34, DESIGN - 74] },
  down: { step: 235, cross: 400, high: 98, low: 302, end: 150, edge: [76, 400 - 76] },
}

function Lock() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden><path d="M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5zM12 14v3" /></svg>
}

export default function Trail({ storyId, count, chapters, previews = [], trail = [], sides = {}, sealed = false, state, progress, completion, onOpen }) {
  const scroller = useRef(null)
  const [room, setRoom] = useState(DESIGN)
  const [span, setSpan] = useState(0)
  const [vertical, setVertical] = useState(portrait)
  const { step: STRIDE, cross, high, low, end, edge } = LAYOUT[vertical ? 'down' : 'across']
  // Стежка нерівна: відстань до глави (gap, у кроках) і висота (y, 0 вгорі … 1 внизу)
  // беруться з опису історії. Без опису глави йдуть рівним зигзагом.
  let reach = 95 - STRIDE
  // фінальна глава є лише там, де кодів більше одного (так само рахує scripts/encrypt.mjs)
  const nodes = Array.from({ length: count > 1 ? count + 1 : count }, (_, index) => {
    const spot = trail[index] ?? {}
    reach += STRIDE * (index ? Math.max(0.85, spot.gap ?? 1) : 1)
    return { n: index + 1, x: reach, y: high + (low - high) * Math.max(0, Math.min(1, spot.y ?? index % 2)) }
  })
  const resume = nodes.find(({ n }) => n === progress?.number)
  const focusX = resume?.x ?? nodes[0].x
  const length = nodes.at(-1).x + end
  // розміри на екрані
  const width = vertical ? cross : length
  const height = vertical ? length : cross
  const screen = (p) => (vertical ? { x: p.y, y: p.x } : p)
  // вертикальна мапа займає всю ширину телефона й гортається вниз;
  // горизонтальна на широкому екрані вміщається цілком, а на вузькому гортається вбік
  const scale = vertical
    ? Math.max(0.7, Math.min(1.15, span / cross))
    : Math.max(room < 300 ? 0.36 : 0.62, Math.min(1.25, room / DESIGN, span >= 720 ? span / width : Infinity))
  // Побічні глави: видно лише ті, до яких уже можна піти (основну главу дочитано,
  // попередню побічну теж). Стають збоку від своєї глави, на її висоті, де стежка відходить.
  const taken = {}
  // уже розставлені побічні: дві побічні однієї глави не мають лягати одна на одну
  const placed = []
  // Решта стоять безіменними уламками: видно, що стежка є, але не видно куди.
  const extras = Object.entries(sides).filter(([, side]) => side.after >= 1 && side.after <= count).map(([id, side]) => {
    const opened = chapters[id]
    const ch = { after: side.after, title: '', ...opened }
    const open = Boolean(opened && state.done[`${storyId}:${ch.after}`] && (!ch.needs || state.done[`${storyId}:${ch.needs}`]))
    const cover = open && opened.cover && opened.images?.[opened.cover.id]
    const origin = nodes[ch.after - 1]
    const turn = taken[ch.after] = (taken[ch.after] ?? 0) + 1
    // вільне місце є навпроти: під верхніми главами і над нижніми
    const dir = origin.y < (high + low) / 2 ? 1 : -1
    // стежки до сусідніх глав розходяться від цієї глави клином; побічна стає посередині клина
    const middle = (y) => {
      const along = (other) => {
        if (!other || Math.abs(other.y - origin.y) < 1) return null
        return origin.x + (other.x - origin.x) * Math.max(0, Math.min(1, (y - origin.y) / (other.y - origin.y)))
      }
      const before = along(nodes[ch.after - 2])
      const after = along(nodes[ch.after])
      const x = before != null && after != null ? (before + after) / 2 : (after ?? before ?? origin.x) + (after != null ? -95 : 95)
      return Math.max(70, Math.min(length - 70, x + (chance(id, 'x') - 0.5) * 16 + (turn > 1 ? (turn % 2 ? 40 : -40) : 0)))
    }
    // …і відсувається далі від своєї глави, доки не перестане зачіпати обкладинки й підписи глав
    // (обкладинка з підписом і уламок побічної мають різні розміри вздовж і поперек стежки)
    const hits = vertical
      ? (x, y) => nodes.some((node) => x + 66 > node.x - 52 && x - 34 < node.x + 134 && y + 76 > node.y - 86 && y - 76 < node.y + 86)
      : (x, y) => nodes.some((node) => x + 78 > node.x - 84 && x - 78 < node.x + 96 && y + 76 > node.y - 54 && y - 34 < node.y + 116)
    const start = Math.max(edge[0], Math.min(edge[1], origin.y + dir * (low - high) * (0.56 + chance(id, 'y') * 0.16) - (dir < 0 && !vertical ? 22 : 0)))
    // уламок побічної з підписом: вздовж стежки й поперек (на вертикальній мапі осі поміняні)
    const crowded = vertical
      ? (x, y) => placed.some((p) => Math.abs(p.x - x) < 112 && Math.abs(p.y - y) < 156)
      : (x, y) => placed.some((p) => Math.abs(p.x - x) < 164 && Math.abs(p.y - y) < 118)
    let y = start
    let x = middle(y)
    for (let step = 1; step <= 14 && (hits(x, y) || crowded(x, y)); step++) {
      const next = start + dir * step * 9
      if (next < edge[0] || next > edge[1]) break
      y = next
      x = middle(y)
    }
    // поперек місця не стало: сусідня побічна відступає вздовж стежки, ближче до вільного боку
    if (crowded(x, y)) {
      const shifts = Array.from({ length: 32 }, (_, i) => (i >> 1) * 12 + 12).map((d, i) => (i % 2 ? -d : d))
      const free = shifts.map((d) => Math.max(70, Math.min(length - 70, x + d))).filter((cx) => !crowded(cx, y))
      x = free.find((cx) => !hits(cx, y)) ?? free[0] ?? x
    }
    placed.push({ x, y })
    // стежка виходить із краю обкладинки глави й заходить у край побічної, оминаючи підписи
    const toward = x >= origin.x ? 1 : -1
    // на вертикальній мапі побічна стоїть збоку від глави: стежка виходить із бічного краю обкладинки
    const flank = y >= origin.y ? 1 : -1
    const from = vertical ? { x: origin.x + 12, y: origin.y + flank * 82 }
      : dir > 0 ? { x: origin.x + toward * 62, y: origin.y + 44 } : { x: origin.x + toward * 34, y: origin.y - 48 }
    const to = vertical ? { x, y: y - flank * 36 } : dir > 0 ? { x, y: y - 30 } : { x: x - toward * 44, y }
    // знизу під побічною стоїть її назва: стежка обходить її збоку
    const via = dir > 0 || vertical ? null : { x: x - toward * 80, y: y + 34 }
    return { id, open, title: open ? tidy(ch.title) : '', cover: cover ? { src: cover, alt: opened.cover.alt } : null, origin, from, to, via, x, y, tilt: (chance(id, 'tilt') - 0.5) * 14, glyph: Math.floor(chance(id, 'glyph') * GLYPHS.length),
      done: Boolean(state.done[`${storyId}:${id}`]), fresh: open && !Object.hasOwn(state.pos, `${storyId}:${id}`) }
  })

  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    if (vertical) el.scrollTop = Math.max(0, (focusX + 30) * scale - el.clientHeight / 2)
    else el.scrollLeft = Math.max(0, focusX * scale - el.clientWidth / 2)
  }, [focusX, scale, vertical])

  useLayoutEffect(() => {
    const el = scroller.current
    const observer = new ResizeObserver(() => { setRoom(el.clientHeight); setSpan(el.clientWidth); setVertical(portrait()) })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="journey">
      <div ref={scroller} onWheel={vertical ? undefined : (e) => { if (!e.deltaX) e.currentTarget.scrollLeft += e.deltaY }} className={`journey-scroll ${vertical ? 'is-vertical' : ''}`} aria-label="Стежка глав" tabIndex={0}>
        <div className="journey-fit" style={{ width: width * scale, height: height * scale }}>
        <div className="journey-map" style={{ width, height, transform: `scale(${scale})` }}>
          <TrailPaths nodes={nodes} branches={extras} width={width} height={height} storyId={storyId} done={state.done} completion={completion} flip={vertical} />
          <ol className="journey-nodes">
            {nodes.map((node) => {
              const { n } = node
              const { x, y } = screen(node)
              const chapter = chapters[n]
              const cover = chapter?.cover && chapter.images?.[chapter.cover.id]
              const image = cover || previews[n - 1]
              const done = Boolean(state.done[`${storyId}:${n}`])
              const final = count > 1 && n === count + 1
              const label = chapter ? tidy(chapter.title) : final ? 'Фінал' : `Глава ${roman(n)}`
              // усі глави відкрито, а фінал ще під печаткою: його відкриває автор, коли настане час
              const waiting = final && !chapter && sealed && nodes.slice(0, -1).every((other) => chapters[other.n])
              return (
                <li key={n} className={`journey-node ${chapter ? 'is-open' : 'is-locked'} ${resume?.n === n && !done ? 'is-current' : ''}`} style={{ left: x - 85, top: y - 50 }}>
                  <button type="button" className="journey-chapter" disabled={!chapter} onClick={() => onOpen(n)} aria-label={chapter ? `Відкрити: ${label}` : `${label}, закрито`} aria-current={resume?.n === n ? 'step' : undefined}>
                    <span className="journey-art"><span className="journey-frame" data-shape={(n - 1) % 5}>
                      {image ? <img src={image} alt={cover ? chapter.cover.alt : ''} width="320" height="210" decoding="async" /> : <span className={`journey-cover-empty ${chapter ? 'is-revealed' : ''}`}>{chapter ? roman(n) : null}</span>}
                      {!chapter && <span className="journey-lock"><Lock /></span>}
                      <span className="journey-number">{roman(n)}</span>
                      {done && <span className="journey-complete" aria-label="прочитано">✓</span>}
                    </span></span>
                    <span className="journey-title">{label}</span>
                    {resume?.n === n && !done ? <span className="journey-caption journey-saved" aria-label={`Місце читання: глава ${roman(n)}, сторінка ${progress.pos + 1}`}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d="M18 3H6v18l6-4 6 4V3Z" /></svg>Твоє місце</span> : chapter && !done ? <span className="journey-caption">відкрито</span> : waiting && <span className="journey-caption">розпалюють удвох</span>}
                  </button>
                </li>
              )
            })}
          </ol>
          {extras.map((branch) => (
            <button key={branch.id} type="button" disabled={!branch.open} className={`journey-extra ${branch.open ? '' : 'is-hidden'} ${branch.cover ? 'has-cover' : ''} ${branch.done ? 'is-done' : ''} ${branch.fresh ? 'is-fresh' : ''}`} style={{ left: screen(branch).x - 75, top: screen(branch).y - (branch.cover ? 29 : branch.open ? 31 : 24) }} onClick={() => onOpen(branch.id)} aria-label={branch.open ? `Побічна стежка: ${branch.title}` : 'Побічна стежка, ще закрита'}>
              <span className="journey-extra-shard" style={{ transform: `rotate(${branch.tilt}deg)` }}>
                {branch.cover ? <>
                  <img src={branch.cover.src} alt={branch.cover.alt} width="224" height="152" decoding="async" />
                  <span className="journey-extra-rune"><svg viewBox="-2 -2 12 18" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden><path d={GLYPHS[branch.glyph]} /></svg></span>
                </> : branch.open ? <svg viewBox="-2 -2 12 18" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden><path d={GLYPHS[branch.glyph]} /></svg> : <b aria-hidden>?</b>}
                {branch.done && <i aria-hidden>✓</i>}
              </span>
              {branch.open && <span className="journey-extra-title">{branch.title}</span>}
            </button>
          ))}
        </div>
        </div>
      </div>
      {!vertical && span > 0 && width * scale > span + 2 && <p className="journey-hint">стежку можна гортати вбік</p>}
    </div>
  )
}
