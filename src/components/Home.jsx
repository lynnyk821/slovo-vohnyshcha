import { useEffect, useRef, useState } from 'react'
import CodeSlots from './CodeSlots.jsx'
import Trail from './Trail.jsx'
import Tour from './Tour.jsx'
import { STORIES } from '../stories.js'
import { readingProgress } from '../lib/journey.js'

const MESSAGES = { bad: 'Руни не відгукнулись. Перевір їх ще раз.', ok: 'Главу відкрито.', known: 'Цю главу вже відкрито.' }

function StoryPage({ story, data, chapters, state, unlock, open, reset, showReset, trailCompletion }) {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  async function submit(code) {
    if (busy) return
    setBusy(true)
    setMsg(null)
    try {
      const res = await unlock(code)
      setMsg({ status: res.status, text: MESSAGES[res.status], at: Date.now() })
      if (res.status !== 'bad') timer.current = setTimeout(() => open(res.sid, res.number), res.status === 'ok' ? 1000 : 500)
    } finally { setBusy(false) }
  }

  const progress = readingProgress(story.id, data?.count ?? 0, chapters, state)
  return (
    <section className="home-story" aria-label={story.title}>
      <header className="home-heading">
        <h1>{story.title}</h1>
        {story.intro && <p className="home-intro">{story.intro}</p>}
      </header>
      {story.sealed ? <div className="home-sealed"><p>Ця стежка ще попереду.</p></div> : (
        <Trail storyId={story.id} count={data?.count ?? 0} chapters={chapters} previews={story.previews} trail={story.trail} sides={data?.sides} sealed={Boolean(data?.sealed)} state={state} progress={progress} completion={trailCompletion} onOpen={(n) => open(story.id, n)} />
      )}
      <div className="home-code">
        <CodeSlots onSubmit={submit} busy={busy} status={msg?.status} stamp={msg?.at} />
        <p role="status" className="sr-only">{busy ? 'Відкриваємо…' : msg?.text ?? '\u00a0'}</p>
      </div>
    </section>
  )
}

export default function Home({ vault, chapters, state, unlock, open, reset, camp, current, trailCompletion }) {
  // назва прихованої історії приходить із її першої глави
  const stories = STORIES.filter((s) => s.sealed || (vault.stories[s.id] && (!s.hidden || Object.keys(chapters[s.id] ?? {}).length > 0)))
    .map((s) => ({ ...s, title: s.title ?? chapters[s.id]?.[1]?.shelf ?? '' }))
  const [active, setActive] = useState(current ?? stories[0]?.id)
  useEffect(() => { if (current) setActive(current) }, [current])
  const story = stories.find((s) => s.id === active) ?? stories[0]

  return (
    <main className="home-screen h-screen-safe" data-tour={story.sealed ? undefined : ''}>
      <StoryPage key={story.id} story={story} data={vault.stories[story.id]} chapters={chapters[story.id] ?? {}} state={state} unlock={unlock} open={open} reset={reset} showReset={Object.keys(state.keys).length > 0 && !story.sealed} trailCompletion={trailCompletion} />
      <footer className="home-foot">
        {!story.sealed && (Object.keys(state.bag ?? {}).length > 0 || Object.values(chapters[story.id] ?? {}).some((ch) => ch.side)) && <button type="button" className="home-camp" onClick={() => camp(story.id)}>Інвентар</button>}
        {stories.length > 1 && <nav className="home-stories" aria-label="Історії">{stories.map((s) => <button key={s.id} type="button" onClick={() => setActive(s.id)} aria-current={story.id === s.id ? 'page' : undefined} aria-label={s.title} title={s.title} />)}</nav>}
        {!story.sealed && Object.keys(state.keys).some((key) => key.startsWith(`${story.id}:`)) && <button type="button" className="home-reset" onClick={() => {
        if (window.confirm(`Почати «${story.title}» спочатку? На цьому пристрої забудуться її відкриті глави, вибори й зібране. Руни доведеться ввести ще раз.`)) reset(story.id)
        }}><span>Почати спочатку</span></button>}
      </footer>
      {!story.sealed && <Tour />}
    </main>
  )
}
