// Формат глави (content/N.md):
//
// Побічна глава лежить у файлі side-<id>.md і в шапці замість number має:
//   side: a1               (ідентифікатор, він же в адресі й у сховищі)
//   after: 2               (після якої основної глави відкривається)
//   needs: a1              (необов'язково: спершу треба дочитати іншу побічну)
//
// ---
// number: 1
// title: Назва
// ending: Рядок наприкінці глави
// draft: true            (необов'язково: чернетка, у збірку не йде)
// shelf: Назва історії   (необов'язково, у главі 1: назва на полиці для історії, якої в src/stories.js
//                         названо не можна, бо її не видно до першого коду)
// ---
// Абзац.
//
// Ще абзац. *Курсив* у зірочках.
//
// ===                    (новий екран)
//
// [background images/place.webp] Опис місця (один раз на початку екрана)
//
// [scene right images/place.webp] Обтікання праворуч (також типово без right)
// [scene left images/place.webp] Обтікання ліворуч
// [scene wide images/place.webp] Ілюстрація між абзацами на всю ширину
//
// [choice tone] Питання вибору
// [image images/scene.webp] Опис ілюстрації (необов'язково, перед варіантами)
// [option kind] Підпис кнопки
// Текст варіанту.
// [option sharp] Інший підпис
// Текст варіанту.
// [end]
//
// [loot mill] Що лежить біля млина   (кімната з речами: кожну забирають тапом)
// [thing herb] Пучок чебрецю          (herb = ресурс із src/lib/game.js)
// [thing spirit] Пляшка оковитої
// [end]
//
// [fight drowner hp=5 lives=3 speed=1300 drop=brain:1,herb:1] Утопець
//                        (image=images/drowner.webp ставить ілюстрацію потвори: бʼють просто по ній)
//                        (бій тапами; далі сторінка не гортається, поки не перемогла.
//                         boss=1 позначає боса: довший бій, зілля особливо доречні)
//
// [riddle home] Текст загадки        (бос, якого не вбити: далі не пустить, поки не відгадано)
// [answer] Хибна відповідь | Що він на це каже
// [answer ok] Правильна відповідь
// [end]
//
// [gifts warm] Підпис                (подарунки, які приймають тапом; далі не пустить, поки не прийнято всі)
// [thing socks] Підпис кнопки | Що на це відповідають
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
  const side = meta.side || null
  if (side && !/^[a-z0-9-]+$/.test(side)) throw new Error(`${file}: side має бути з малих латинських літер і цифр`)
  if (side && !Number(meta.after)) throw new Error(`${file}: побічній главі потрібен after`)
  const number = side || Number(meta.number)
  if (!number) throw new Error(`${file}: у шапці немає number`)

  const parsedPages = m[2]
    .split(/^===\s*$/m)
    .map((p, i) => parseBlocks(p, `${file}, екран ${i + 1}`))
    .filter((p) => p.length)
  const backgrounds = parsedPages.map((blocks) => blocks.find((block) => block.t === 'background')?.image ?? null)
  const pages = parsedPages.map((blocks) => blocks.filter((block) => block.t !== 'background'))
  if (pages.some((blocks) => !blocks.length)) throw new Error(`${file}: екран із фоном потребує тексту`)

  return {
    number,
    ...(side ? { side: true, after: Number(meta.after), ...(meta.needs ? { needs: meta.needs } : {}) } : {}),
    title: meta.title || '',
    ending: meta.ending || '',
    draft: meta.draft === 'true',
    ...(meta.shelf ? { shelf: meta.shelf } : {}),
    ...(meta.cover ? { cover: { file: meta.cover, alt: meta.coverAlt || meta.title || 'Ілюстрація глави' } } : {}),
    ...(backgrounds.some(Boolean) ? { backgrounds } : {}),
    pages,
  }
}

function parseBlocks(text, where) {
  const root = []
  // стек: куди зараз складаємо абзаци
  let choice = null
  let target = root
  let cond = null
  let loot = null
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
    } else if ((mm = line.match(/^\[background\s+([^\]]+)\]\s*(.*)$/))) {
      flush()
      if (choice || cond || root.length) throw new Error(`${where}: [background] має бути один раз на початку екрана`)
      if (!mm[2]) throw new Error(`${where}: фон потребує опису`)
      root.push({ t: 'background', image: { file: mm[1].trim(), alt: mm[2] } })
    } else if ((mm = line.match(/^\[scene(?:\s+(left|right|wide))?\s+([^\]]+)\]\s*(.*)$/))) {
      flush()
      if (choice || cond) throw new Error(`${where}: [scene] усередині іншого блоку`)
      if (!mm[3]) throw new Error(`${where}: ілюстрація потребує опису`)
      root.push({ t: 'scene', layout: mm[1] || 'right', image: { file: mm[2].trim(), alt: mm[3] } })
    } else if ((mm = line.match(/^\[choice\s+([\w-]+)\]\s*(.*)$/))) {
      flush()
      if (choice || cond) throw new Error(`${where}: [choice] усередині іншого блоку`)
      choice = { t: 'choice', id: mm[1], prompt: mm[2], options: [] }
      root.push(choice)
      target = null
    } else if ((mm = line.match(/^\[loot\s+([\w-]+)\]\s*(.*)$/))) {
      flush()
      if (choice || cond || loot) throw new Error(`${where}: [loot] усередині іншого блоку`)
      loot = { t: 'loot', id: mm[1], prompt: mm[2], things: [] }
      root.push(loot)
      target = null
    } else if ((mm = line.match(/^\[gifts\s+([\w-]+)\]\s*(.*)$/))) {
      flush()
      if (choice || cond || loot) throw new Error(`${where}: [gifts] усередині іншого блоку`)
      loot = { t: 'gifts', id: mm[1], prompt: mm[2], things: [] }
      root.push(loot)
      target = null
    } else if ((mm = line.match(/^\[riddle\s+([\w-]+)\]\s*(.+)$/))) {
      flush()
      if (choice || cond || loot) throw new Error(`${where}: [riddle] усередині іншого блоку`)
      loot = { t: 'riddle', id: mm[1], prompt: mm[2], things: [] }
      root.push(loot)
      target = null
    } else if ((mm = line.match(/^\[answer(\s+ok)?\]\s*(.+)$/))) {
      if (loot?.t !== 'riddle') throw new Error(`${where}: [answer] поза [riddle]`)
      const [label, taunt = ''] = mm[2].split('|').map((part) => part.trim())
      loot.things.push({ label, ok: Boolean(mm[1]), taunt })
    } else if ((mm = line.match(/^\[thing\s+([\w-]+)\]\s*(.+)$/))) {
      if (loot?.t === 'gifts') {
        const [label, reply = ''] = mm[2].split('|').map((part) => part.trim())
        loot.things.push({ item: mm[1], label, reply })
      } else {
        if (loot?.t !== 'loot') throw new Error(`${where}: [thing] поза [loot]`)
        loot.things.push({ item: mm[1], label: mm[2] })
      }
    } else if ((mm = line.match(/^\[fight\s+([\w-]+)((?:\s+[\w-]+=[\w:,.\/-]+)*)\]\s*(.+)$/))) {
      flush()
      if (choice || cond || loot) throw new Error(`${where}: [fight] усередині іншого блоку`)
      const opts = Object.fromEntries(mm[2].trim().split(/\s+/).filter(Boolean).map((pair) => pair.split('=')))
      root.push({
        t: 'fight', id: mm[1], name: mm[3], hp: Number(opts.hp ?? 4), lives: Number(opts.lives ?? 3),
        speed: Number(opts.speed ?? 1300), boss: opts.boss === '1',
        ...(opts.image ? { image: { file: opts.image, alt: mm[3] } } : {}),
        drop: (opts.drop ?? '').split(',').filter(Boolean).map((pair) => { const [item, n] = pair.split(':'); return { item, n: Number(n ?? 1) } }),
      })
    } else if ((mm = line.match(/^\[image\s+([^\]]+)\]\s*(.*)$/))) {
      flush()
      if (!choice || choice.options.length || choice.image) {
        throw new Error(`${where}: [image] має бути один раз між [choice] і першим [option]`)
      }
      if (!mm[2]) throw new Error(`${where}: ілюстрація потребує опису`)
      choice.image = { file: mm[1].trim(), alt: mm[2] }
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
      if (!choice && !cond && !loot) throw new Error(`${where}: зайвий [end]`)
      if (loot && !loot.things.length) throw new Error(`${where}: у [${loot.t}] немає речей`)
      if (loot?.t === 'riddle' && loot.things.filter((a) => a.ok).length !== 1) throw new Error(`${where}: у загадки має бути рівно одна відповідь [answer ok]`)
      if (choice && choice.options.length < 2) throw new Error(`${where}: у виборі менше двох варіантів`)
      choice = null
      cond = null
      loot = null
      target = root
    } else {
      if (!target) throw new Error(`${where}: текст між [choice] і першим [option]`)
      para.push(line)
    }
  }
  flush()
  if (choice || cond || loot) throw new Error(`${where}: блок не закрито через [end]`)
  return root
}
