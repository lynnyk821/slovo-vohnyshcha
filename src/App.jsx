import { useCallback, useEffect, useRef, useState } from 'react'
import vault from './data/vault.json'
import { combineKeys, decryptJson, deriveKey, fromB64, normalizeCode, toB64 } from './lib/crypto.js'
import { clearState, loadState, saveState } from './lib/store.js'
import Home from './components/Home.jsx'
import Reader from './components/Reader.jsx'
import Finale from './components/Finale.jsx'

const salt = fromB64(vault.salt)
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
      const payload = await decryptJson(fromB64(keys[id]), story.chapters[n])
      if (payload) {
        chapters[sid][n] = payload
        good[id] = keys[id]
      }
    }
    const all = range(story.count).map((n) => good[`${sid}:${n}`])
    if (story.final && all.every(Boolean)) {
      const payload = await decryptJson(await combineKeys(all.map(fromB64)), story.final)
      if (payload) chapters[sid][story.count + 1] = payload
    }
  }
  return { chapters, keys: good }
}

function parseRoute() {
  const m = window.location.hash.match(/^#\/([\w-]+)(?:\/(\d+|final))?$/)
  if (!m) return { name: 'home' }
  if (!m[2]) return { name: 'home', sid: m[1] }
  if (m[2] === 'final') return { name: 'final', sid: m[1] }
  return { name: 'read', sid: m[1], n: Number(m[2]) }
}

export default function App() {
  const [state, setState] = useState(loadState)
  const [chapters, setChapters] = useState(null)
  const [route, setRoute] = useState(parseRoute)
  const stateRef = useRef(state)
  stateRef.current = state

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
        setState((s) => ({ ...s, keys: res.keys }))
        return { status: known ? 'known' : 'ok', sid, number: Number(n) }
      }
    }
    return { status: 'bad' }
  }, [])

  const patch = useCallback((fn) => setState((s) => ({ ...s, ...fn(s) })), [])

  const reset = useCallback(() => {
    setState(clearState())
    setChapters(Object.fromEntries(Object.keys(vault.stories).map((sid) => [sid, {}])))
    go('#/')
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
        onExit={() => go(`#/${route.sid}`)}
        onFinale={() => go(`#/${route.sid}/final`)}
      />
    )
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
      reset={reset}
    />
  )
}
