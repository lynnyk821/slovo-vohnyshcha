import { useId } from 'react'
import { chance, mainTrail, sideTrail } from '../lib/trail.js'

function Spark({ path }) {
  return (
    <g className="journey-spark">
      <circle className="journey-spark-halo" r="6"><animateMotion dur="1.8s" path={path} fill="freeze" /></circle>
      <circle className="journey-spark-tail" r="1.5"><animateMotion dur="1.8s" begin="0.08s" path={path} fill="freeze" /></circle>
      <circle className="journey-spark-core" r="2.3"><animateMotion dur="1.8s" path={path} fill="freeze" /></circle>
    </g>
  )
}

export default function TrailPaths({ nodes, branches, width, height, storyId, done, completion }) {
  const id = useId()
  const paths = nodes.slice(0, -1).map((node, i) => ({
    id: node.n, curve: mainTrail(node, nodes[i + 1], `${storyId}:${node.n}`), read: Boolean(done[`${storyId}:${node.n}`]),
  }))
  const sides = branches.map((branch) => ({ ...branch, curve: sideTrail(branch.from, branch.to, `${storyId}:${branch.id}`, branch.via) }))
  const flash = completion?.storyId === storyId ? completion : null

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
            <stop offset="0" stopColor="#e0e6dc" stopOpacity="0.75" />
            <stop offset="0.45" stopColor="#dce4dc" stopOpacity="0.12" />
            <stop offset="0.72" stopColor="#e0e6dc" stopOpacity="0.35" />
            <stop offset="1" stopColor="#e0e6dc" stopOpacity="0.65" />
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
          {flash?.chapter === branch.id && <Spark key={flash.at} path={branch.curve.d} />}
        </g>
      })}
    </svg>
  )
}
