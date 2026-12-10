// Голоси для озвучки (Gemini 3.8 Flash TTS). Ключ GEMINI_API_KEY лежить у .env (не в git).
// Усе, що створює скрипт, лягає в content/<історія>/: voices.json (збережені голоси й ролі)
// і voice-lab/*.wav (зразки послухати). Тека content/ у git не йде.
//
//   npm run voices -- list [фільтр]                        готові голоси Google (бібліотека)
//   npm run voices -- try Algenib,Gacrux [--text "…"] [--style "…"]
//                                                         озвучити зразок кількома голосами
//   npm run voices -- design ім'я --prompt "опис голосу" [--gender male|female]
//                                                         створити свій голос і зберегти назавжди
//   npm run voices -- cast роль голос [--style "…"]       закріпити голос за роллю (narrator, герой…)
//   npm run voices -- show                                що збережено
//
// --story slovo (типово), --model gemini-3.8-flash-tts (типово)

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

const API = 'https://generativelanguage.googleapis.com/v1beta'
const KEY = process.env.GEMINI_API_KEY

// Нейтральний зразок, не з книжки: оповідь і пряма мова.
const SAMPLE = 'Дорога петляла між пагорбами, і вітер ніс запах диму з далекого села. Він зупинився, прислухався й повільно поклав руку на руків\'я меча. — Не підходь ближче, — тихо сказав він. — Тут щось не так.'

const args = process.argv.slice(2)
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  if (i < 0) return fallback
  const value = args[i + 1]
  args.splice(i, 2)
  return value
}
const story = flag('story', 'slovo')
const model = flag('model', 'gemini-3.8-flash-tts')
const dir = join('content', story)
const file = join(dir, 'voices.json')
const lab = join(dir, 'voice-lab')

async function load() {
  return existsSync(file) ? JSON.parse(await readFile(file, 'utf8')) : { model, designed: {}, cast: {} }
}
async function save(data) {
  await writeFile(file, JSON.stringify(data, null, 2) + '\n')
}

async function api(path, body, attempt = 1) {
  if (!KEY) throw new Error('Немає GEMINI_API_KEY: поклади його в .env (GEMINI_API_KEY=…)')
  const res = await fetch(`${API}/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'x-goog-api-key': KEY, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const text = await res.text()
  // Ліміт запитів на хвилину: чекаємо, скільки просять, і пробуємо ще раз.
  if (res.status === 429 && attempt <= 5) {
    const wait = Number(text.match(/retry in (\d+)/i)?.[1] ?? 60) + 2
    console.log(`… ліміт запитів, чекаю ${wait} с`)
    await new Promise((r) => setTimeout(r, wait * 1000))
    return api(path, body, attempt + 1)
  }
  if (!res.ok) throw new Error(`${res.status} ${path}: ${text.slice(0, 800)}`)
  return JSON.parse(text)
}

// Озвучити текст одним голосом. Повертає WAV (24 кГц, моно, 16 біт).
export async function speak(text, voice, style = '') {
  const res = await api('interactions', {
    model,
    input: [{ type: 'user_input', content: [{ type: 'text', text, ...(style ? { annotations: [{ type: 'speech_metadata', style }] } : {}) }] }],
    response_format: { type: 'audio' },
    generation_config: { speech_config: [{ voice }] },
  })
  const audio = (res.steps ?? []).filter((s) => s.type === 'model_output').flatMap((s) => s.content ?? []).find((c) => c.type === 'audio')
  if (!audio?.data) throw new Error(`Відповідь без аудіо: ${JSON.stringify(res).slice(0, 800)}`)
  return Buffer.from(audio.data, 'base64')
}

// Ім'я з voices.json (свій голос чи роль) → ідентифікатор для API.
function resolve(data, name) {
  if (data.cast[name]) return { voice: resolve(data, data.cast[name].voice).voice, style: data.cast[name].style ?? '' }
  if (data.designed[name]) return { voice: data.designed[name].id, style: '' }
  return { voice: name, style: '' }
}

const commands = {
  async list(filter = '') {
    const res = await api('voices')
    const voices = res.voices ?? res.items ?? []
    const needle = filter.toLowerCase()
    for (const v of voices) {
      const line = JSON.stringify(v)
      if (!needle || line.toLowerCase().includes(needle)) console.log(line)
    }
    if (!voices.length) console.log(JSON.stringify(res, null, 2).slice(0, 2000))
  },

  async try(names) {
    if (!names) throw new Error('Вкажи голоси через кому: try Algenib,Gacrux')
    const text = flag('text', SAMPLE)
    const style = flag('style', '')
    const data = await load()
    await mkdir(lab, { recursive: true })
    for (const name of names.split(',').map((n) => n.trim()).filter(Boolean)) {
      const target = resolve(data, name)
      const wav = await speak(text, target.voice, style || target.style)
      const out = join(lab, `${name}${style ? '-styled' : ''}.wav`)
      await writeFile(out, wav)
      console.log(`✓ ${out}`)
    }
  },

  async design(name) {
    const prompt = flag('prompt')
    const gender = flag('gender', 'male')
    if (!name || !prompt) throw new Error('design ім\'я --prompt "опис голосу"')
    if (!/^[\w-]+$/.test(name)) throw new Error('Ім\'я голосу: латиниця, цифри, - або _')
    const data = await load()
    if (data.designed[name]) throw new Error(`Голос «${name}» уже є. Візьми інше ім'я.`)
    const res = await api('voices', {
      store: true,
      voice: { model, type: 'prompted', display_name: name, gender, language_code: 'uk-UA', prompted: { input: prompt } },
    })
    const id = res.id ?? res.voice?.id ?? res.name
    if (!id) throw new Error(`Не бачу id у відповіді: ${JSON.stringify(res).slice(0, 800)}`)
    data.designed[name] = { id, prompt, gender, created: new Date().toISOString().slice(0, 10) }
    await save(data)
    await mkdir(lab, { recursive: true })
    const sample = res.sample_audio?.data ?? res.voice?.sample_audio?.data
    if (sample) await writeFile(join(lab, `${name}-design.wav`), Buffer.from(sample, 'base64'))
    await writeFile(join(lab, `${name}.wav`), await speak(SAMPLE, id))
    console.log(`✓ голос «${name}» збережено (${id}). Послухай ${join(lab, `${name}.wav`)}`)
  },

  async cast(role, voice) {
    if (!role || !voice) throw new Error('cast роль голос [--style "…"]')
    const style = flag('style', '')
    const data = await load()
    data.cast[role] = { voice, ...(style ? { style } : {}) }
    await save(data)
    console.log(`✓ ${role} → ${voice}${style ? ` (${style})` : ''}`)
  },

  async show() {
    console.log(JSON.stringify(await load(), null, 2))
  },
}

const [command, ...rest] = args
if (!commands[command]) {
  console.log('Команди: list, try, design, cast, show (подробиці на початку scripts/voices.mjs)')
  process.exit(command ? 1 : 0)
}
commands[command](...rest).catch((e) => { console.error(e.message); process.exit(1) })
