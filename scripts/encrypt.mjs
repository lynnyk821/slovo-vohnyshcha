// Шифрує content/*.md у src/data/vault.json.
//   npm run encrypt          тільки готові глави
//   npm run encrypt:drafts   разом із чернетками (для локальної перевірки)
import { readFile, writeFile, readdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { parseChapter } from './parse.mjs'
import {
  ITERATIONS, toB64, fromB64, normalizeCode, deriveKey, combineKeys, encryptJson, decryptJson,
} from '../src/lib/crypto.js'

const root = new URL('..', import.meta.url)
const contentDir = new URL('content/', root)
const vaultFile = new URL('src/data/vault.json', root)
const withDrafts = process.argv.includes('--drafts')

const secrets = JSON.parse(await readFile(new URL('secrets.json', contentDir), 'utf8'))
const codes = secrets.codes.map(normalizeCode)
if (codes.length !== 4) throw new Error('у secrets.json має бути рівно 4 коди')

// Перевірка фінальної фрази: початки кодів мають складатись у фразу.
const kept = codes.map((c, i) => c.slice(0, secrets.keep[i])).join('')
const phrase = secrets.phrase.flat().join('')
if (kept !== phrase) throw new Error(`початки кодів (${kept}) не складаються у фразу (${phrase})`)

// Сіль лишається та сама між збірками: ключі, які вже збережені
// в її браузері, і далі відкривають глави після правок тексту.
let salt
if (existsSync(vaultFile)) {
  const old = JSON.parse(await readFile(vaultFile, 'utf8'))
  if (old.salt && old.iterations === ITERATIONS) salt = fromB64(old.salt)
}
salt ??= crypto.getRandomValues(new Uint8Array(16))

const keys = await Promise.all(codes.map((c) => deriveKey(c, salt)))
const finalKey = await combineKeys(keys)

const vault = { v: 1, salt: toB64(salt), iterations: ITERATIONS, drafts: withDrafts, chapters: {}, final: null }
const files = (await readdir(contentDir)).filter((f) => f.endsWith('.md')).sort()

for (const f of files) {
  const ch = parseChapter(await readFile(new URL(f, contentDir), 'utf8'), f)
  const { draft, ...payload } = ch
  if (draft && !withDrafts) {
    console.log(`  пропущено  глава ${ch.number} (чернетка)`)
    continue
  }
  let blob
  if (ch.number >= 1 && ch.number <= 4) {
    blob = await encryptJson(keys[ch.number - 1], payload)
    if (!(await decryptJson(keys[ch.number - 1], blob))) throw new Error('самоперевірка не пройшла')
    vault.chapters[ch.number] = blob
  } else if (ch.number === 5) {
    payload.finale = { codes, keep: secrets.keep, phrase: secrets.phrase }
    blob = await encryptJson(finalKey, payload)
    vault.final = blob
  } else {
    throw new Error(`${f}: number має бути від 1 до 5`)
  }
  const choices = ch.pages.flat().filter((b) => b.t === 'choice').length
  console.log(
    `  зашифровано глава ${ch.number}${draft ? ' (ЧЕРНЕТКА)' : ''}: «${ch.title}», екранів ${ch.pages.length}, виборів ${choices}`,
  )
}

await writeFile(vaultFile, JSON.stringify(vault) + '\n')
console.log(`готово: src/data/vault.json${withDrafts ? '  (з чернетками, НЕ для публікації)' : ''}`)
