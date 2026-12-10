// Лише для локальної перевірки: складає src/data/dev-unlock.json із ключами всіх глав,
// щоб не вводити коди руками. Основні глави позначаються прочитаними (інакше не видно
// побічних стежок), а самі побічні стежки треба пройти по-справжньому. Печатки фіналів теж беруться звідси. Файл у .gitignore і в збірку для сайту не потрапляє.
//   node scripts/dev-unlock.mjs   →   відкрити http://localhost:.../?unlock
import { readFile, writeFile } from 'node:fs/promises'
import { deriveKey, fromB64, normalizeCode, toB64 } from '../src/lib/crypto.js'

const root = new URL('..', import.meta.url)
const vault = JSON.parse(await readFile(new URL('src/data/vault.json', root), 'utf8'))
const keys = {}
const done = {}
const seals = {}
for (const sid of Object.keys(vault.stories)) {
  const { codes, seal } = JSON.parse(await readFile(new URL(`content/${sid}/secrets.json`, root), 'utf8'))
  if (seal) seals[sid] = seal
  for (const [i, code] of codes.entries()) {
    keys[`${sid}:${i + 1}`] = toB64(await deriveKey(normalizeCode(code), fromB64(vault.salt)))
    done[`${sid}:${i + 1}`] = true
  }
}
await writeFile(new URL('src/data/dev-unlock.json', root), JSON.stringify({ keys, done, seals }) + '\n')
console.log('готово: src/data/dev-unlock.json. Відкрий локальний сайт з ?unlock в адресі.')
