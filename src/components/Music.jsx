import { useEffect, useRef, useState } from 'react'
import { MUSIC } from '../music.js'

// Музика: на мапі своя, у кожної глави своя, у бою бойова. Файли лежать у src/assets/music.
const FILES = Object.fromEntries(Object.entries(import.meta.glob('../assets/music/*.{mp3,ogg,m4a}', { eager: true, query: '?url', import: 'default' }))
  .map(([path, url]) => [path.split('/').pop().replace(/\.\w+$/, ''), url]))
// Власна музика з теки local (вона не в git): файл «2-щось.mp3» грає в главі 2 замість штатної мелодії.
const LOCAL = {}
for (const [path, url] of Object.entries(import.meta.glob('../assets/music/local/*.{mp3,ogg,m4a,flac}', { eager: true, query: '?url', import: 'default' }))) {
  const scene = path.split('/').pop().replace(/\.\w+$/, '').split('-')[0]
  ;(LOCAL[scene] ??= []).push(url)
}
// Музика за замовчуванням вимкнена: вмикає її лише сама читачка, і цей вибір запам'ятовується.
// (Старий ключ «:sound» сам записував «on» кожному, тож тепер ключ новий.)
const KEY = 'slovo-vohnyshcha:music'
const remembered = () => { try { return localStorage.getItem(KEY) === 'on' } catch { return false } }
const VOLUME = 0.35

// '#/slovo/2' → '2', '#/slovo/a1' → 'a1', усе інше → 'home'
function place() {
  const part = window.location.hash.match(/^#\/[\w-]+\/([\w-]+)$/)?.[1]
  return part && MUSIC[part] ? part : 'home'
}

export default function Music() {
  const [on, setOn] = useState(remembered)
  const [where, setWhere] = useState(place)
  const [fight, setFight] = useState(false)
  const audio = useRef(null)
  const queue = useRef([])
  const scene = fight && MUSIC.fight ? 'fight' : where

  useEffect(() => {
    const onHash = () => { setWhere(place()); setFight(false) }
    const onFight = (e) => setFight(Boolean(e.detail))
    window.addEventListener('hashchange', onHash)
    window.addEventListener('slovo:fight', onFight)
    return () => { window.removeEventListener('hashchange', onHash); window.removeEventListener('slovo:fight', onFight) }
  }, [])

  useEffect(() => {
    const el = new Audio()
    el.volume = VOLUME
    audio.current = el
    return () => { el.pause(); audio.current = null }
  }, [])

  useEffect(() => {
    const el = audio.current
    if (!el) return
    if (!on) return el.pause()
    const tracks = LOCAL[scene] ?? (MUSIC[scene] ?? MUSIC.home ?? []).map((name) => FILES[name]).filter(Boolean)
    if (!tracks.length) return el.pause()
    const next = () => {
      if (!queue.current.length) queue.current = [...tracks].sort(() => Math.random() - 0.5)
      el.src = queue.current.pop()
      el.volume = VOLUME
      el.play().catch(() => {})
    }
    queue.current = []
    // стара мелодія швидко стихає, нова починається
    let fade
    if (el.src && !el.paused) {
      fade = setInterval(() => {
        el.volume = Math.max(0, el.volume - 0.05)
        if (el.volume <= 0.01) { clearInterval(fade); next() }
      }, 40)
    } else next()
    el.addEventListener('ended', next)
    // браузер не дає грати без дотику: чекаємо першого
    const wake = () => { if (el.paused) el.play().catch(() => {}) }
    window.addEventListener('pointerdown', wake)
    return () => { clearInterval(fade); el.removeEventListener('ended', next); window.removeEventListener('pointerdown', wake) }
  }, [on, scene])

  if (!Object.keys(FILES).length && !Object.keys(LOCAL).length) return null
  return (
    <button type="button" className={`home-sound ${on ? '' : 'is-off'}`} onClick={() => setOn((v) => { try { localStorage.setItem(KEY, v ? 'off' : 'on') } catch { /* не страшно */ } return !v })} aria-pressed={on} aria-label={on ? 'Вимкнути музику' : 'Увімкнути музику'} title={on ? 'Вимкнути музику' : 'Увімкнути музику'}>♪</button>
  )
}
