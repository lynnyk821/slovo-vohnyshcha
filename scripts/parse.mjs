// Формат глави (content/N.md):
//
// ---
// number: 1
// title: Назва
// ending: Рядок наприкінці глави
// draft: true            (необов'язково: чернетка, у збірку не йде)
// ---
// Абзац.
//
// Ще абзац. *Курсив* у зірочках.
//
// ===                    (новий екран)
//
// [choice tone] Питання вибору
// [option kind] Підпис кнопки
// Текст варіанту.
// [option sharp] Інший підпис
// Текст варіанту.
// [end]
//
// [if tone=kind]         (рядок-відлуння вибору з будь-якої попередньої глави)
// Абзац тільки для цього варіанту.
// [end]

export function parseChapter(src, file = '') {
  const m = src.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/)
  if (!m) throw new Error(`${file}: немає шапки між ---`)
  const meta = {}
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':')
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim()
  }
  const number = Number(meta.number)
  if (!number) throw new Error(`${file}: у шапці немає number`)

  const pages = m[2]
    .split(/^===\s*$/m)
    .map((p, i) => parseBlocks(p, `${file}, екран ${i + 1}`))
    .filter((p) => p.length)

  return {
    number,
    title: meta.title || '',
    ending: meta.ending || '',
    draft: meta.draft === 'true',
    pages,
  }
}

function parseBlocks(text, where) {
  const root = []
  // стек: куди зараз складаємо абзаци
  let choice = null
  let target = root
  let cond = null
  let para = []

  const flush = () => {
    if (para.length) target.push({ t: 'p', x: para.join(' ') })
    para = []
  }

  for (const raw of text.split('\n')) {
    const line = raw.trim()
    let mm
    if (!line) {
      flush()
    } else if ((mm = line.match(/^\[choice\s+([\w-]+)\]\s*(.*)$/))) {
      flush()
      if (choice || cond) throw new Error(`${where}: [choice] усередині іншого блоку`)
      choice = { t: 'choice', id: mm[1], prompt: mm[2], options: [] }
      root.push(choice)
      target = null
    } else if ((mm = line.match(/^\[option\s+([\w-]+)\]\s*(.*)$/))) {
      flush()
      if (!choice) throw new Error(`${where}: [option] поза [choice]`)
      const opt = { id: mm[1], label: mm[2], blocks: [] }
      choice.options.push(opt)
      target = opt.blocks
    } else if ((mm = line.match(/^\[if\s+([\w-]+)=([\w-]+)\]$/))) {
      flush()
      if (choice || cond) throw new Error(`${where}: [if] усередині іншого блоку`)
      cond = { t: 'if', id: mm[1], opt: mm[2], blocks: [] }
      root.push(cond)
      target = cond.blocks
    } else if (line === '[end]') {
      flush()
      if (!choice && !cond) throw new Error(`${where}: зайвий [end]`)
      if (choice && choice.options.length < 2) throw new Error(`${where}: у виборі менше двох варіантів`)
      choice = null
      cond = null
      target = root
    } else {
      if (!target) throw new Error(`${where}: текст між [choice] і першим [option]`)
      para.push(line)
    }
  }
  flush()
  if (choice || cond) throw new Error(`${where}: блок не закрито через [end]`)
  return root
}
