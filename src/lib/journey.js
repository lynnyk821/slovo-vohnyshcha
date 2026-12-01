export function readingProgress(storyId, count, chapters, state) {
  const numbers = Array.from({ length: count + 1 }, (_, index) => index + 1)
  const visited = numbers.filter((n) => chapters[n] && Object.hasOwn(state.pos, `${storyId}:${n}`))
  const number = numbers.find((n) => n === state.lastRead?.[storyId] && chapters[n])
    ?? visited.find((n) => !state.done[`${storyId}:${n}`])
    ?? visited.at(-1)
    ?? numbers.find((n) => chapters[n])
  if (!number) return null
  const total = chapters[number].pages.length
  return {
    number,
    total,
    pos: Math.min(state.pos[`${storyId}:${number}`] ?? 0, total - 1),
    done: Boolean(state.done[`${storyId}:${number}`]),
  }
}

export const roman = (number) => ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][number - 1] ?? number
