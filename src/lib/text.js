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

// Розгортає блоки екрана з урахуванням зроблених виборів.
// Зупиняється на першому несхваленому виборі.
export function unfold(blocks, choices) {
  const out = []
  for (const b of blocks) {
    if (b.t === 'p') {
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
