import { useCallback, useEffect, useRef, useState } from 'react'
import vault from './data/vault.json'
import { combineKeys, decryptJson, deriveKey, fromB64, normalizeCode, sideKey, toB64 } from './lib/crypto.js'
import { loadState, saveState } from './lib/store.js'
import { spread } from './lib/text.js'
import Home from './components/Home.jsx'
import Reader from './components/Reader.jsx'
import Finale from './components/Finale.jsx'
import Camp from './components/Camp.jsx'
import { brew, canBrew } from './lib/game.js'

const salt = fromB64(vault.salt)

// Локальна перевірка: scripts/dev-unlock.mjs кладе поруч ключі всіх глав, а ?unlock в адресі
// їх підхоплює. На сайті цього файла немає (він у .gitignore), і в бойовій збірці гілка вимкнена.
const devUnlock = import.meta.env.DEV ? Object.values(import.meta.glob('./data/dev-unlock.json', { eager: true, import: 'default' }))[0] : null
function initialState() {
  const state = loadState()
  if (!devUnlock || !new URLSearchParams(window.location.search).has('unlock')) return state
  return { ...state, keys: { ...state.keys, ...devUnlock.keys }, done: { ...state.done, ...devUnlock.done }, hintSeen: true }
}
// Печатки фіналів: src/data/seal.json ({ "історія": "base64" }) зʼявляється на сайті, лише коли автор
// знімає печатку (GitHub Actions → «Відкрити фінал»). Поки файла немає, фінал запечатаної історії закритий.
const seals = {
  ...Object.values(import.meta.glob('./data/seal.json', { eager: true, import: 'default' }))[0],
  ...(devUnlock && new URLSearchParams(window.location.search).has('unlock') ? devUnlock.seals : {}),
}
const range = (count) => Array.from({ length: count }, (_, i) => i + 1)

// Відкриває все, що можна відкрити збереженими ключами.
// Ключі мають вигляд "історія:глава". Фінальна глава історії має номер count + 1.
async function openAll(keys) {
  const chapters = {}
  const good = {}
  for (const [sid, story] of Object.entries(vault.stories)) {
    chapters[sid] = {}
    for (const n of Object.keys(story.chapters)) {
      const id = `${sid}:${n}`
      if (!keys[id]) continue
      const key = fromB64(keys[id])
      const payload = await decryptJson(key, story.chapters[n])
      if (payload) {
        chapters[sid][n] = { ...spread(payload), imageKey: key }
        good[id] = keys[id]
      }
    }
    // побічні глави відкриваються разом з основною, до якої прикріплені
    for (const [id, side] of Object.entries(story.sides ?? {})) {
      const parent = good[`${sid}:${side.after}`]
      if (!parent) continue
      const key = await sideKey(fromB64(parent), id)
      const payload = await decryptJson(key, side.blob)
      if (payload) chapters[sid][id] = { ...spread(payload), imageKey: key }
    }
    const all = range(story.count).map((n) => good[`${sid}:${n}`])
    const seal = story.sealed ? seals[sid] : null
    if (story.final && all.every(Boolean) && (!story.sealed || seal)) {
      const key = await combineKeys([...all, ...(seal ? [seal] : [])].map(fromB64))
      const payload = await decryptJson(key, story.final)
      if (payload) chapters[sid][story.count + 1] = { ...spread(payload), imageKey: key }
    }
  }
  return { chapters, keys: good }
}

function parseRoute() {
  const m = window.location.hash.match(/^#\/([\w-]+)(?:\/([\w-]+))?$/)
  if (!m) return { name: 'home' }
  if (!m[2]) return { name: 'home', sid: m[1] }
  if (m[2] === 'final') return { name: 'final', sid: m[1] }
  if (m[2] === 'camp') return { name: 'camp', sid: m[1] }
  return { name: 'read', sid: m[1], n: /^\d+$/.test(m[2]) ? Number(m[2]) : m[2] }
}

export default function App() {
  const [state, setState] = useState(initialState)
  const [chapters, setChapters] = useState(null)
  const [route, setRoute] = useState(parseRoute)
  const stateRef = useRef(state)
  stateRef.current = state
  const celebrated = useRef(new Set(Object.keys(state.done).filter((id) => state.done[id])))
  const [trailCompletion, setTrailCompletion] = useState(null)

  useEffect(() => {
    if (!trailCompletion) return
    const timer = setTimeout(() => setTrailCompletion(null), 2200)
    return () => clearTimeout(timer)
  }, [trailCompletion])

  useEffect(() => saveState(state), [state])

  useEffect(() => {
    let alive = true
    openAll(stateRef.current.keys).then((res) => {
      if (!alive) return
      setChapters(res.chapters)
      setState((s) => ({ ...s, keys: res.keys }))
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    const onHash = () => setRoute(parseRoute())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = useCallback((hash) => {
    window.location.hash = hash
  }, [])

  // Код не знає, від якої він історії: пробуємо всі замки.
  const unlock = useCallback(async (raw) => {
    const code = normalizeCode(raw)
    if (code.length < 4) return { status: 'bad' }
    const key = await deriveKey(code, salt, vault.iterations)
    for (const [sid, story] of Object.entries(vault.stories)) {
      for (const n of Object.keys(story.chapters)) {
        if (!(await decryptJson(key, story.chapters[n]))) continue
        const id = `${sid}:${n}`
        const known = Boolean(stateRef.current.keys[id])
        const res = await openAll({ ...stateRef.current.keys, [id]: toB64(key) })
        setChapters(res.chapters)
        // Глава відкрита вперше: закладка й позначка «прочитано» могли лишитись від старого ключа
        // (наприклад, після зміни кодів), тож починаємо її з першої сторінки.
        const fresh = (obj) => (known ? obj : Object.fromEntries(Object.entries(obj ?? {}).filter(([k]) => k !== id)))
        setState((s) => ({ ...s, keys: res.keys, pos: fresh(s.pos), done: fresh(s.done) }))
        return { status: known ? 'known' : 'ok', sid, number: Number(n) }
      }
    }
    return { status: 'bad' }
  }, [])

  const patch = useCallback((fn) => setState((s) => ({ ...s, ...fn(s) })), [])

  const leaveReader = useCallback((sid, chapter) => {
    const id = `${sid}:${chapter}`
    if (stateRef.current.done[id] && !celebrated.current.has(id)) {
      celebrated.current.add(id)
      setTrailCompletion({ storyId: sid, chapter, at: Date.now() })
    }
    go(`#/${sid}`)
  }, [go])

  // «Почати спочатку» стосується однієї історії: її ключі, закладки, вибори, забрані речі й виграні бої.
  // Решта історій лишаються як були.
  const chaptersRef = useRef(null)
  chaptersRef.current = chapters
  const reset = useCallback((sid) => {
    const own = (key) => key.startsWith(`${sid}:`)
    const ids = { choice: new Set(), loot: new Set(), fight: new Set(), riddle: new Set(), gifts: new Set() }
    const walk = (blocks) => blocks.forEach((b) => {
      if (ids[b.t]) ids[b.t].add(b.id)
      if (b.t === 'choice') b.options.forEach((o) => walk(o.blocks))
      if (b.t === 'if') walk(b.blocks)
    })
    Object.values(chaptersRef.current?.[sid] ?? {}).forEach((ch) => ch.pages.forEach(walk))
    celebrated.current.clear()
    setTrailCompletion(null)
    const drop = (obj, gone) => Object.fromEntries(Object.entries(obj ?? {}).filter(([k]) => !gone(k)))
    setState((s) => {
      const keys = drop(s.keys, own)
      const { [sid]: _, ...lastRead } = s.lastRead ?? {}
      return {
        ...s, keys, lastRead,
        pos: drop(s.pos, own), done: drop(s.done, own),
        choices: drop(s.choices, (k) => ids.choice.has(k)),
        taken: drop(s.taken, (k) => ids.loot.has(k.slice(0, k.lastIndexOf(':'))) || ids.gifts.has(k.slice(0, k.lastIndexOf(':')))),
        won: drop(s.won, (k) => ids.fight.has(k) || ids.riddle.has(k) || ids.gifts.has(k)),
        // торба поки одна на всі історії; порожніє, коли не лишилось жодної відкритої
        bag: Object.keys(keys).length ? s.bag : {},
      }
    })
    setChapters((all) => ({ ...all, [sid]: {} }))
    go(`#/${sid}`)
  }, [go])

  if (!chapters) {
    return <div className="h-screen-safe grid place-items-center text-muted italic">…</div>
  }

  const story = route.sid && chapters[route.sid]

  if (route.name === 'read' && story?.[route.n]) {
    return (
      <Reader
        key={`${route.sid}:${route.n}`}
        storyId={route.sid}
        chapter={story[route.n]}
        state={state}
        patch={patch}
        onExit={() => leaveReader(route.sid, route.n)}
        onFinale={() => go(`#/${route.sid}/final`)}
        branches={Object.entries(story).filter(([, ch]) => ch.side && ch.after === route.n && (!ch.needs || state.done[`${route.sid}:${ch.needs}`])).map(([id, ch]) => ({ id, title: ch.title, done: Boolean(state.done[`${route.sid}:${id}`]) }))}
        onBranch={(id) => go(`#/${route.sid}/${id}`)}
      />
    )
  }

  if (route.name === 'camp') {
    return <Camp bag={state.bag} onExit={() => go(`#/${route.sid}`)} onBrew={(recipe) => patch((s) => (canBrew(s.bag, recipe) ? { bag: brew(s.bag, recipe) } : {}))} />
  }

  if (route.name === 'final') {
    const finale = story && Object.values(story).find((ch) => ch.finale)?.finale
    if (finale) return <Finale finale={finale} onExit={() => go(`#/${route.sid}`)} />
  }

  return (
    <Home
      vault={vault}
      chapters={chapters}
      state={state}
      unlock={unlock}
      current={route.sid}
      open={(sid, n) => go(`#/${sid}/${n}`)}
      camp={(sid) => go(`#/${sid}/camp`)}
      reset={reset}
      trailCompletion={trailCompletion}
    />
  )
}
