// Спільний код для браузера і для scripts/encrypt.mjs (Node 20+).
const te = new TextEncoder()
const td = new TextDecoder()

export const ITERATIONS = 310000

export function toB64(buf) {
  const bytes = new Uint8Array(buf)
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
  }
  return btoa(s)
}

export function fromB64(s) {
  const bin = atob(s)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

// Кириличні літери, які виглядають як латинські: якщо вона набере код
// з української розкладки, схожі знаки все одно зарахуються.
const LOOKALIKE = {
  А: 'A', В: 'B', Е: 'E', І: 'I', К: 'K', М: 'M', Н: 'H',
  О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X', У: 'Y',
}

export function normalizeCode(raw) {
  return String(raw)
    .toUpperCase()
    .replace(/[АВЕІКМНОРСТХУ]/g, (c) => LOOKALIKE[c])
    .replace(/[^A-Z0-9]/g, '')
}

export async function deriveKey(code, salt, iterations = ITERATIONS) {
  const material = await crypto.subtle.importKey('raw', te.encode(code), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    256,
  )
  return new Uint8Array(bits)
}

// Ключ фінальної глави: з усіх чотирьох ключів разом, по порядку.
export async function combineKeys(keys) {
  const all = new Uint8Array(keys.length * 32)
  keys.forEach((k, i) => all.set(k, i * 32))
  return new Uint8Array(await crypto.subtle.digest('SHA-256', all))
}

// Ключ побічної глави: з ключа основної глави, після якої вона відкривається.
// Окремого коду їй не треба.
export async function sideKey(parentKey, id) {
  const tag = te.encode(`side:${id}`)
  const all = new Uint8Array(parentKey.length + tag.length)
  all.set(parentKey)
  all.set(tag, parentKey.length)
  return new Uint8Array(await crypto.subtle.digest('SHA-256', all))
}

async function aesKey(keyBytes, usage) {
  return crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, [usage])
}

export async function encryptJson(keyBytes, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await aesKey(keyBytes, 'encrypt'),
    te.encode(JSON.stringify(data)),
  )
  return { iv: toB64(iv), ct: toB64(ct) }
}

// Повертає розшифрований об'єкт або null, якщо ключ не підходить.
export async function decryptJson(keyBytes, blob) {
  try {
    const pt = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromB64(blob.iv) },
      await aesKey(keyBytes, 'decrypt'),
      fromB64(blob.ct),
    )
    return JSON.parse(td.decode(pt))
  } catch {
    return null
  }
}

// Те саме для двійкових даних (картинки глав): на виході 12 байтів IV і шифротекст.
export async function encryptBytes(keyBytes, bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(keyBytes, 'encrypt'), bytes))
  const out = new Uint8Array(iv.length + ct.length)
  out.set(iv)
  out.set(ct, iv.length)
  return out
}

// Повертає розшифровані байти або null, якщо ключ не підходить.
export async function decryptBytes(keyBytes, data) {
  try {
    const all = new Uint8Array(data)
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(0, 12) }, await aesKey(keyBytes, 'decrypt'), all.subarray(12)))
  } catch {
    return null
  }
}

// Пакунок картинок: 4 байти довжини заголовка, заголовок JSON { id: [зсув, довжина, тип] }, далі самі файли.
export function packImages(images) {
  const index = {}
  let offset = 0
  for (const [id, { type, bytes }] of Object.entries(images)) {
    index[id] = [offset, bytes.length, type]
    offset += bytes.length
  }
  const head = new TextEncoder().encode(JSON.stringify(index))
  const out = new Uint8Array(4 + head.length + offset)
  new DataView(out.buffer).setUint32(0, head.length, true)
  out.set(head, 4)
  let at = 4 + head.length
  for (const { bytes } of Object.values(images)) {
    out.set(bytes, at)
    at += bytes.length
  }
  return out
}

export function unpackImages(data) {
  const size = new DataView(data.buffer, data.byteOffset, data.byteLength).getUint32(0, true)
  const index = JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + size)))
  const body = 4 + size
  return Object.fromEntries(Object.entries(index).map(([id, [offset, length, type]]) => [id, { type, bytes: data.subarray(body + offset, body + offset + length) }]))
}
