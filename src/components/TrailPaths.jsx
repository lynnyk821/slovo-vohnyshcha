import { useId } from 'react'
import { chance, mainTrail, sideTrail } from '../lib/trail.js'

const HOLD = '0 0 1 1'
const r3 = (v) => Math.min(1, Math.max(0, v)).toFixed(3)

// Світлячки на побічних стежках літають по черзі: вилітають з-за обкладинки основної глави, без зупинок
// летять до побічної й ховаються за нею, а за кілька секунд вилітають і так само летять назад.
// Світяться рівно; гаснуть і спалахують лише за обкладинками, тож оком цього не видно.
// Швидкість дорогою плавно міняється (на стиках відрізків вона однакова, тож ривків і зупинок немає).
// Розклад спільний і детермінований (від id стежок), потім коло повторюється.
// lengths: довжина шляху кожного світлячка в точках мапи, щоб швидкість не залежала від довжини стежки
function fireflyDance(ids, lengths, seed) {
  if (!ids.length) return {}
  let n = 0
  const rnd = () => chance(seed, `fly-${n++}`)
  const move = Object.fromEntries(ids.map((id) => [id, [{ t: 0, p: 0, ease: HOLD }]]))
  const light = Object.fromEntries(ids.map((id) => [id, [{ t: 0, o: 0 }]]))
  const free = Object.fromEntries(ids.map((id) => [id, 0]))

  // один переліт від `from` до `to`, починаючи з `start`; повертає час прильоту
  const leg = (id, from, to, start) => {
    const track = move[id]
    const cuts = Array.from({ length: 1 + Math.floor(rnd() * 2) }, () => 0.2 + rnd() * 0.6).sort((x, y) => x - y)
    const marks = [0, ...cuts, 1].map((k) => from + (to - from) * k)
    const parts = marks.slice(1).map((p, i) => {
      const dist = Math.abs(p - marks[i])
      return { p, dist, dur: (dist * lengths[id]) / (65 + rnd() * 40) }
    })
    // швидкість на стиках: середня між сусідніми відрізками; на старті трохи повільніше, біля глави не гальмує
    const speed = parts.map((part) => part.dist / part.dur)
    const joints = [speed[0] * (0.65 + rnd() * 0.2), ...speed.slice(1).map((v, i) => (v + speed[i]) / 2), speed.at(-1) * (0.85 + rnd() * 0.15)]
    if (track.at(-1).t < start) track.push({ t: start, p: from, ease: HOLD })
    let t = start
    parts.forEach((part, i) => {
      const k = part.dur / part.dist
      track.at(-1).ease = `0.333 ${r3(joints[i] * k / 3)} 0.667 ${r3(1 - joints[i + 1] * k / 3)}`
      t += part.dur
      track.push({ t, p: part.p, ease: HOLD })
    })
    const glow = light[id]
    const fade = 0.05
    glow.push({ t: start, o: 0 }, { t: start + fade, o: 1 }, { t: t - fade, o: 1 }, { t, o: 0 })
    return t
  }

  let time = 0.3 + rnd() * 0.8
  let last = null
  for (let i = 0; i < ids.length * 2; i++) {
    const pool = ids.length > 1 ? ids.filter((id) => id !== last) : ids
    const id = pool[Math.floor(rnd() * pool.length)]
    const start = Math.max(time, free[id])
    const arrived = leg(id, 0, 1, start)
    const back = leg(id, 1, 0, arrived + 3 + rnd() * 2.5)
    free[id] = back + 3 + rnd() * 3
    // наступний вилітає, поки цей сидить у главі
    time = arrived + 1.5 + rnd() * 2.5
    last = id
  }
  const total = Math.max(time, ...Object.values(free)) + 1 + rnd() * 2
  const times = (list) => list.map((f) => (f.t / total).toFixed(4)).join(';')
  return Object.fromEntries(ids.map((id) => {
    const track = [...move[id], { t: total, p: 0 }]
    const glow = [...light[id], { t: total, o: 0 }]
    return [id, {
      motion: {
        dur: `${total.toFixed(2)}s`,
        keyTimes: times(track),
        keyPoints: track.map((f) => f.p.toFixed(4)).join(';'),
        keySplines: track.slice(0, -1).map((f) => f.ease).join(';'),
      },
      light: { dur: `${total.toFixed(2)}s`, keyTimes: times(glow), values: glow.map((f) => f.o).join(';') },
    }]
  }))
}

function wobble(id) {
  const r = (salt) => chance(id, salt)
  const offset = (k) => `${((r(`wx${k}`) - 0.5) * 3).toFixed(2)} ${((r(`wy${k}`) - 0.5) * 3.4).toFixed(2)}`
  return {
    drift: `0 0;${offset(1)};${offset(2)};${offset(3)};0 0`,
    driftDur: `${(4.5 + r('wd') * 4).toFixed(2)}s`,
  }
}

function Spark({ path }) {
  const motion = { path, dur: '1.8s', fill: 'freeze' }
  return (
    <g className="journey-spark">
      <circle className="journey-spark-halo" r="6"><animateMotion {...motion} /></circle>
      <circle className="journey-spark-tail" r="1.5"><animateMotion {...motion} begin="0.08s" /></circle>
      <circle className="journey-spark-core" r="2.3"><animateMotion {...motion} /></circle>
    </g>
  )
}

function Firefly({ path, id, dance }) {
  const motion = { path, ...dance.motion, repeatCount: 'indefinite', calcMode: 'spline' }
  const life = wobble(id)
  const spline = '0.45 0 0.55 1'
  return (
    <g className="journey-spark is-looping" opacity="0">
      <animate attributeName="opacity" {...dance.light} repeatCount="indefinite" />
      <animateTransform attributeName="transform" type="translate" values={life.drift} dur={life.driftDur}
        repeatCount="indefinite" calcMode="spline" keySplines={Array(4).fill(spline).join(';')} />
      <g>
        <circle className="journey-spark-halo" r="6"><animateMotion {...motion} /></circle>
        <circle className="journey-spark-tail" r="1.5"><animateMotion {...motion} begin="0.12s" /></circle>
        <circle className="journey-spark-core" r="2.3"><animateMotion {...motion} /></circle>
      </g>
    </g>
  )
}

// Шлях світлячка: від середини обкладинки основної глави до краю, далі стежкою, і в середину побічної.
// Обкладинки лежать поверх стежок, тож кінці шляху сховані за ними.
function flightPath(branch, curve, flip) {
  const screen = (p) => (flip ? { x: p.y, y: p.x } : { x: p.x, y: p.y })
  const a = screen(branch.origin)
  const b = screen(branch)
  const first = curve.point(0)
  const end = curve.point(1)
  let length = Math.hypot(first.x - a.x, first.y - a.y) + Math.hypot(b.x - end.x, b.y - end.y)
  for (let i = 1, prev = first; i <= 40; i++) {
    const p = curve.point(i / 40)
    length += Math.hypot(p.x - prev.x, p.y - prev.y)
    prev = p
  }
  return { d: `M${a.x} ${a.y}L${first.x} ${first.y}${curve.d.replace(/^M[^C]*/, '')}L${b.x} ${b.y}`, length }
}

export default function TrailPaths({ nodes, branches, width, height, storyId, done, completion, flip = false }) {
  const id = useId()
  const paths = nodes.slice(0, -1).map((node, i) => ({
    id: node.n, curve: mainTrail(node, nodes[i + 1], `${storyId}:${node.n}`, flip), read: Boolean(done[`${storyId}:${node.n}`]),
  }))
  const sides = branches.map((branch) => ({ ...branch, curve: sideTrail(branch.from, branch.to, `${storyId}:${branch.id}`, branch.via, flip) }))
  const flash = completion?.storyId === storyId ? completion : null
  const flights = Object.fromEntries(sides.filter((branch) => branch.open).map((branch) => [branch.id, flightPath(branch, branch.curve, flip)]))
  const flying = Object.keys(flights)
  const dance = fireflyDance(flying, Object.fromEntries(flying.map((fid) => [fid, flights[fid].length])), storyId)
  const danceKey = flying.join(',')

  return (
    <svg className="journey-links" viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <defs>
        <filter id={`${id}-ink`} x="-15%" y="-15%" width="130%" height="130%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035 0.18" numOctaves="2" seed="7" result="grain" />
          <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.3" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        {paths.filter((path) => !path.read).map((path) => {
          const a = path.curve.point(0)
          const b = path.curve.point(1)
          return <linearGradient key={path.id} id={`${id}-mist-${path.id}`} gradientUnits="userSpaceOnUse" x1={a.x} y1={a.y} x2={b.x} y2={b.y}>
            <stop offset="0" style={{ stopColor: 'var(--trail-mist)' }} stopOpacity="0.75" />
            <stop offset="0.45" style={{ stopColor: 'var(--trail-mist)' }} stopOpacity="0.12" />
            <stop offset="0.72" style={{ stopColor: 'var(--trail-mist)' }} stopOpacity="0.35" />
            <stop offset="1" style={{ stopColor: 'var(--trail-mist)' }} stopOpacity="0.65" />
          </linearGradient>
        })}
      </defs>
      {paths.map((path) => <g key={path.id} className={`journey-path ${path.read ? 'is-read' : 'is-ahead'}`} data-chapter={path.id}>
        <path d={path.curve.d} className="journey-track-shadow" />
        {path.read ? <>
          <path d={path.curve.d} className="journey-track-edge" />
          <path d={path.curve.d} className="journey-track-ink" filter={`url(#${id}-ink)`} />
          <path d={path.curve.d} className="journey-track-grain" />
          {[0.37, 0.61, 0.79].map((t, i) => {
            const point = path.curve.point(t + (chance(path.id, `ember-${i}`) - 0.5) * 0.06)
            return <circle key={i} cx={point.x} cy={point.y} r={i === 1 ? 1.5 : 1} className="journey-path-ember" />
          })}
        </> : <path d={path.curve.d} className="journey-track-ahead" stroke={`url(#${id}-mist-${path.id})`} />}
        {flash?.chapter === path.id && <Spark key={flash.at} path={path.curve.d} />}
      </g>)}
      {sides.map((branch) => {
        return <g key={branch.id} className={`journey-side-path ${branch.open ? '' : 'is-hidden'} ${branch.done ? 'is-read' : ''}`}>
          <path d={branch.curve.d} className="journey-side-shadow" />
          <path d={branch.curve.d} className="journey-side-track" filter={`url(#${id}-ink)`} />
          {branch.open && <Firefly key={danceKey} id={`${storyId}:${branch.id}`} path={flights[branch.id].d} dance={dance[branch.id]} />}
        </g>
      })}
    </svg>
  )
}
