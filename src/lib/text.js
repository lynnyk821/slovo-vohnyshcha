export const ORDINALS = ['перша', 'друга', 'третя', 'четверта', 'пʼята']

// Дрібна типографіка: апостроф і нерозривний пробіл після тире в репліках.
export function tidy(s) {
  return s
    .replace(/(\p{L})'(\p{L})/gu, '$1ʼ$2')
    .replace(/^— /, '— ')
    .replace(/ — /g, ' — ')
}

// *курсив* -> масив шматків
export function inline(s) {
  return tidy(s)
    .split(/(\*[^*]+\*)/g)
    .filter(Boolean)
    .map((part) => (part.startsWith('*') && part.endsWith('*') ? { em: part.slice(1, -1) } : { text: part }))
}

// Короткий текст перед вибором не залишає ілюстрацію саму в порожній колонці.
export function flowBlocks(blocks) {
  const out = []
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i]
    if (block.t === 'scene' && block.layout !== 'wide' && out.at(-1)?.t === 'p') {
      let following = 0
      for (let j = i + 1; j < blocks.length && blocks[j].t === 'p'; j++) following += blocks[j].x.length
      if (following < 180) {
        const paragraph = out.pop()
        out.push(block, paragraph)
        continue
      }
    }
    out.push(block)
  }
  return out
}

// Розгортає блоки екрана з урахуванням зроблених виборів.
// Зупиняється на першому несхваленому виборі.
export function unfold(blocks, choices, won = {}) {
  const out = []
  for (const b of blocks) {
    if (b.t === 'p' || b.t === 'scene' || b.t === 'loot') {
      out.push(b)
    } else if (b.t === 'fight' || b.t === 'riddle' || b.t === 'gifts') {
      // бій, загадка чи неприйняті подарунки зупиняють сторінку, поки їх не подолано
      out.push(b)
      if (!won[b.id]) return { items: out, pending: false, blocked: true }
    } else if (b.t === 'if') {
      if (choices[b.id] === b.opt) out.push(...b.blocks)
    } else if (b.t === 'choice') {
      const picked = b.options.find((o) => o.id === choices[b.id])
      if (!picked) {
        out.push({ t: 'ask', choice: b })
        return { items: out, pending: true, blocked: false }
      }
      out.push({ t: 'picked', label: picked.label, prompt: b.prompt, id: b.id })
      out.push(...picked.blocks.map((x) => ({ ...x, fresh: b.id })))
    }
  }
  return { items: out, pending: false, blocked: false }
}

// Автор пише главу короткими екранами, а читають її довшими сторінками: по два екрани на сторінку.
// Так на сторінці завжди досить тексту, і гортати доводиться вдвічі рідше.
export function spread(chapter, size = 2) {
  if (!chapter?.pages || chapter.pages.length <= 1) return chapter
  const pages = []
  const backgrounds = []
  for (let i = 0; i < chapter.pages.length; i += size) {
    // одна й та сама ілюстрація двічі на сторінці не потрібна: лишаємо першу
    const seen = new Set()
    pages.push(chapter.pages.slice(i, i + size).flatMap(flowBlocks).filter((block) => {
      if (block.t !== 'scene') return true
      const key = block.image?.id ?? block.image?.file
      if (seen.has(key)) return false
      seen.add(key)
      return true
    }))
    backgrounds.push(chapter.backgrounds?.slice(i, i + size).find(Boolean) ?? null)
  }
  return { ...chapter, pages, ...(chapter.backgrounds ? { backgrounds } : {}) }
}
