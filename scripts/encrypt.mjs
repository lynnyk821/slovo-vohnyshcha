// Шифрує content/<історія>/*.md у src/data/vault.json.
//   npm run encrypt          тільки готові глави
//   npm run encrypt:drafts   разом із чернетками (для локальної перевірки)
//
// У теці кожної історії: N.md (глави) і secrets.json:
//   { "codes": ["...", ...], "finale": { "keep": [...], "phrase": [[...], ...] } }
// Глави 1..K відкриваються своїми кодами. Якщо кодів більше одного, глава K+1
// фінальна: її ключ складається з усіх K ключів. Блок finale необов'язковий.
// Побічні глави (side-<id>.md) шифруються ключем, похідним від ключа глави after.
import { readFile, writeFile, readdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { resolve, relative, sep, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseChapter } from './parse.mjs'
import {
  ITERATIONS, toB64, fromB64, normalizeCode, deriveKey, combineKeys, sideKey, encryptJson, decryptJson,
} from '../src/lib/crypto.js'

const root = new URL('..', import.meta.url)
const contentDir = new URL('content/', root)
const vaultFile = new URL('src/data/vault.json', root)
const withDrafts = process.argv.includes('--drafts')

// Сіль лишається та сама між збірками: ключі, які вже збережені
// в її браузері, і далі відкривають глави після правок тексту.
let salt
if (existsSync(vaultFile)) {
  const old = JSON.parse(await readFile(vaultFile, 'utf8'))
  if (old.salt && old.iterations === ITERATIONS) salt = fromB64(old.salt)
}
salt ??= crypto.getRandomValues(new Uint8Array(16))

const vault = { v: 2, salt: toB64(salt), iterations: ITERATIONS, drafts: withDrafts, stories: {} }
const seenCodes = new Set()

// Ілюстрації лишаються приватними: вбудовуємо їх у зашифрований вміст.
async function embedImages(chapter, dir) {
  const base = fileURLToPath(dir)
  const types = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' }
  const images = {}
  const seen = new Map()
  const cover = chapter.cover && { image: chapter.cover }
  const backgrounds = chapter.backgrounds?.map((image) => image && ({ image }))
  for (const block of [...chapter.pages.flat(), ...(cover ? [cover] : []), ...(backgrounds?.filter(Boolean) ?? [])]) {
    if (!block.image) continue
    const path = resolve(base, block.image.file)
    const local = relative(base, path)
    const type = types[extname(path).toLowerCase()]
    if (!local || local === '..' || local.startsWith(`..${sep}`) || !type) {
      throw new Error('Ілюстрація має бути PNG, JPEG або WebP усередині теки історії')
    }
    let id = seen.get(path)
    if (!id) {
      id = `image-${seen.size + 1}`
      const bytes = await readFile(path)
      images[id] = `data:${type};base64,${bytes.toString('base64')}`
      seen.set(path, id)
    }
    block.image = { id, alt: block.image.alt }
  }
  if (cover) chapter.cover = cover.image
  if (backgrounds) chapter.backgrounds = backgrounds.map((block) => block?.image ?? null)
  if (seen.size) chapter.images = images
}

const dirs = (await readdir(contentDir, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort()
for (const sid of dirs) {
  const dir = new URL(`${sid}/`, contentDir)
  const secrets = JSON.parse(await readFile(new URL('secrets.json', dir), 'utf8'))
  const codes = secrets.codes.map(normalizeCode)
  for (const c of codes) {
    if (seenCodes.has(c)) throw new Error(`${sid}: код повторюється в іншій главі чи історії`)
    seenCodes.add(c)
  }
  if (secrets.finale) {
    const kept = codes.map((c, i) => c.slice(0, secrets.finale.keep[i])).join('')
    const phrase = secrets.finale.phrase.flat().join('')
    if (kept !== phrase) throw new Error(`${sid}: початки кодів не складаються у фінальну фразу`)
  }

  const keys = await Promise.all(codes.map((c) => deriveKey(c, salt)))
  const finalNumber = codes.length > 1 ? codes.length + 1 : null
  const story = { count: codes.length, chapters: {}, final: null, sides: {} }
  console.log(`${sid}:`)

  const files = (await readdir(dir)).filter((f) => f.endsWith('.md')).sort()
  for (const f of files) {
    const ch = parseChapter(await readFile(new URL(f, dir), 'utf8'), `${sid}/${f}`)
    const { draft, ...payload } = ch
    if (draft && !withDrafts) {
      console.log(`  пропущено  ${ch.side ? 'побічна' : 'глава'} ${ch.number} (чернетка)`)
      continue
    }
    await embedImages(payload, dir)
    if (ch.side) {
      if (ch.after < 1 || ch.after > codes.length) throw new Error(`${sid}/${f}: after має бути від 1 до ${codes.length}`)
      if (story.sides[ch.number]) throw new Error(`${sid}/${f}: side «${ch.number}» повторюється`)
      story.sides[ch.number] = { after: ch.after, blob: await encryptJson(await sideKey(keys[ch.after - 1], ch.number), payload) }
    } else if (ch.number >= 1 && ch.number <= codes.length) {
      const blob = await encryptJson(keys[ch.number - 1], payload)
      if (!(await decryptJson(keys[ch.number - 1], blob))) throw new Error('самоперевірка не пройшла')
      story.chapters[ch.number] = blob
    } else if (ch.number === finalNumber) {
      if (secrets.finale) payload.finale = { codes, ...secrets.finale }
      story.final = await encryptJson(await combineKeys(keys), payload)
    } else {
      throw new Error(`${sid}/${f}: number має бути від 1 до ${finalNumber ?? codes.length}`)
    }
    const choices = ch.pages.flat().filter((b) => b.t === 'choice').length
    console.log(
      `  зашифровано ${ch.side ? 'побічна' : 'глава'} ${ch.number}${draft ? ' (ЧЕРНЕТКА)' : ''}: «${ch.title}», екранів ${ch.pages.length}, виборів ${choices}`,
    )
  }
  vault.stories[sid] = story
}

await writeFile(vaultFile, JSON.stringify(vault) + '\n')
console.log(`готово: src/data/vault.json${withDrafts ? '  (з чернетками, НЕ для публікації)' : ''}`)
