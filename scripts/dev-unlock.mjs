// Лише для локальної перевірки: складає src/data/dev-unlock.json із ключами всіх глав,
// щоб не вводити коди руками. Файл у .gitignore і в збірку для сайту не потрапляє.
//   node scripts/dev-unlock.mjs   →   відкрити http://localhost:.../?unlock
import { readFile, writeFile, readdir } from 'node:fs/promises'
import { deriveKey, fromB64, normalizeCode, toB64 } from '../src/lib/crypto.js'

const root = new URL('..', import.meta.url)
const vault = JSON.parse(await readFile(new URL('src/data/vault.json', root), 'utf8'))
const keys = {}
const done = {}
for (const sid of Object.keys(vault.stories)) {
  const { codes } = JSON.parse(await readFile(new URL(`content/${sid}/secrets.json`, root), 'utf8'))
  for (const [i, code] of codes.entries()) {
    keys[`${sid}:${i + 1}`] = toB64(await deriveKey(normalizeCode(code), fromB64(vault.salt)))
    done[`${sid}:${i + 1}`] = true
  }
  for (const file of await readdir(new URL(`content/${sid}/`, root))) {
    const side = file.match(/^side-([a-z0-9-]+)\.md$/)
    if (side) done[`${sid}:${side[1]}`] = true
  }
}
await writeFile(new URL('src/data/dev-unlock.json', root), JSON.stringify({ keys, done }) + '\n')
console.log('готово: src/data/dev-unlock.json. Відкрий локальний сайт з ?unlock в адресі.')
