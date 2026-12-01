import { useCallback, useEffect, useRef, useState } from 'react'
import vault from './data/vault.json'
import { combineKeys, decryptJson, deriveKey, fromB64, normalizeCode, toB64 } from './lib/crypto.js'
import { clearState, loadState, saveState } from './lib/store.js'
import Home from './components/Home.jsx'
import Reader from './components/Reader.jsx'
import Finale from './components/Finale.jsx'

const salt = fromB64(vault.salt)

// Відкриває все, що можна відкрити збереженими ключами.
async function openAll(keys) {
  const chapters = {}
  const good = {}
  for (const n of Object.keys(keys)) {
    const blob = vault.chapters[n]
    if (!blob) continue
    const payload = await decryptJson(fromB64(keys[n]), blob)
    if (payload) {
      chapters[n] = payload
      good[n] = keys[n]
    }
  }
  if (vault.final && [1, 2, 3, 4].every((n) => good[n])) {
    const finalKey = await combineKeys([1, 2, 3, 4].map((n) => fromB64(good[n])))
    const payload = await decryptJson(finalKey, vault.final)
    if (payload) chapters[5] = payload
  }
  return { chapters, keys: good }
}

function parseRoute() {
  const h = window.location.hash
  const m = h.match(/^#\/g\/(\d)$/)
  if (m) return { name: 'read', n: Number(m[1]) }
  if (h === '#/final') return { name: 'final' }
  return { name: 'home' }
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

  const unlock = useCallback(async (raw) => {
    const code = normalizeCode(raw)
    if (code.length < 4) return { status: 'bad' }
    const key = await deriveKey(code, salt, vault.iterations)
    for (const n of Object.keys(vault.chapters)) {
      if (!(await decryptJson(key, vault.chapters[n]))) continue
      const known = Boolean(stateRef.current.keys[n])
      const keys = { ...stateRef.current.keys, [n]: toB64(key) }
      const res = await openAll(keys)
      setChapters(res.chapters)
      setState((s) => ({ ...s, keys: res.keys }))
      return { status: known ? 'known' : 'ok', number: Number(n) }
    }
    return { status: 'bad' }
  }, [])

  const patch = useCallback((fn) => setState((s) => ({ ...s, ...fn(s) })), [])

  const reset = useCallback(() => {
    setState(clearState())
    setChapters({})
    go('#/')
  }, [go])

  if (!chapters) {
    return <div className="h-screen-safe grid place-items-center text-muted italic">…</div>
  }

  if (route.name === 'read' && chapters[route.n]) {
    return (
      <Reader
        key={route.n}
        chapter={chapters[route.n]}
        state={state}
        patch={patch}
        onExit={() => go('#/')}
        onFinale={() => go('#/final')}
      />
    )
  }

  if (route.name === 'final' && chapters[5]?.finale) {
    return <Finale finale={chapters[5].finale} onExit={() => go('#/')} />
  }

  return <Home chapters={chapters} state={state} unlock={unlock} open={(n) => go(`#/g/${n}`)} reset={reset} />
}
