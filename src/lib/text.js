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
export function unfold(blocks, choices) {
  const out = []
  for (const b of blocks) {
    if (b.t === 'p' || b.t === 'scene') {
      out.push(b)
    } else if (b.t === 'if') {
      if (choices[b.id] === b.opt) out.push(...b.blocks)
    } else if (b.t === 'choice') {
      const picked = b.options.find((o) => o.id === choices[b.id])
      if (!picked) {
        out.push({ t: 'ask', choice: b })
        return { items: out, pending: true }
      }
      out.push({ t: 'picked', label: picked.label, prompt: b.prompt, id: b.id })
      out.push(...picked.blocks.map((x) => ({ ...x, fresh: b.id })))
    }
  }
  return { items: out, pending: false }
}
