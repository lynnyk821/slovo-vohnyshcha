import { decryptBytes, unpackImages } from './crypto.js'

// Картинки глави лежать окремим зашифрованим файлом у public/vault (див. scripts/encrypt.mjs).
// Підтягуємо його, лише коли главу відкривають, і тримаємо в пам'яті до кінця сесії.
const cache = new Map()

export function loadImages(chapter) {
  const file = chapter?.imageFile
  if (!file || !chapter.imageKey) return Promise.resolve(null)
  if (!cache.has(file)) {
    const job = fetch(`${import.meta.env.BASE_URL}vault/${file}`)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(String(res.status)))))
      .then((data) => decryptBytes(chapter.imageKey, data))
      .then((plain) => {
        if (!plain) throw new Error('key')
        const urls = {}
        for (const [id, { type, bytes }] of Object.entries(unpackImages(plain))) {
          urls[id] = URL.createObjectURL(new Blob([bytes], { type }))
        }
        return urls
      })
      .catch(() => {
        cache.delete(file) // наступного разу спробуємо ще
        return null
      })
    cache.set(file, job)
  }
  return cache.get(file)
}
