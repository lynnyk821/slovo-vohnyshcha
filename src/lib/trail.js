export function chance(id, salt) {
  let hash = 2166136261
  for (const char of `${id}/${salt}`) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return ((hash >>> 0) % 1000) / 1000
}

const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })

function smooth(points) {
  const curves = points.slice(0, -1).map((a, i) => {
    const b = points[i + 1]
    const before = points[i - 1] ?? a
    const after = points[i + 2] ?? b
    return [a, { x: a.x + (b.x - before.x) / 6, y: a.y + (b.y - before.y) / 6 },
      { x: b.x - (after.x - a.x) / 6, y: b.y - (after.y - a.y) / 6 }, b]
  })
  return {
    d: `M${points[0].x} ${points[0].y}` + curves.map(([, c, d, b]) => `C${c.x} ${c.y} ${d.x} ${d.y} ${b.x} ${b.y}`).join(''),
    point(t) {
      const position = Math.max(0, Math.min(1, t)) * curves.length
      const index = Math.min(curves.length - 1, Math.floor(position))
      const local = position - index
      const [a, b, c, d] = curves[index]
      return mix(mix(mix(a, b, local), mix(b, c, local), local), mix(mix(b, c, local), mix(c, d, local), local), local)
    },
  }
}

// flip: мапа стоїть вертикально (телефон). Точки рахуються так само, «вздовж» і «поперек»,
// а на екран лягають із поміняними x і y.
const swap = (p) => ({ x: p.y, y: p.x })

export function mainTrail(a, b, id, flip = false) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const sway = (chance(id, 'sway') - 0.5) * 28
  const points = [a,
    { x: a.x + dx * 0.26, y: a.y + dy * 0.08 + sway },
    { x: a.x + dx * (0.48 + chance(id, 'middle') * 0.09), y: a.y + dy * 0.53 - sway },
    { x: a.x + dx * 0.78, y: a.y + dy * 0.92 + sway * 0.5 }, b]
  return smooth(flip ? points.map(swap) : points)
}

// Побічна стежка: одна плавна дуга від краю глави до краю побічної, з легким вигином убік.
export function sideTrail(a, b, id, via, flip = false) {
  const bend = (chance(id, 'bend') - 0.5) * 36
  const points = via ? [a, via, b] : [a, { x: (a.x + b.x) / 2 + bend, y: (a.y + b.y) / 2 }, b]
  return smooth(flip ? points.map(swap) : points)
}
