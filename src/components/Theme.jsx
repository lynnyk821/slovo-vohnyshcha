import { useEffect, useState } from 'react'

// Світла або темна тема. Початкову ставить скрипт в index.html (до першого кадру, щоб не блимало):
// за вибором читачки, а якщо вона ще не обирала, то за налаштуванням системи.
export const THEME_KEY = 'slovo-vohnyshcha:theme'
const BAR = { light: '#f3f4ef', dark: '#1b2123' }
const system = () => (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
const saved = () => { try { const t = localStorage.getItem(THEME_KEY); return t === 'light' || t === 'dark' ? t : null } catch { return null } }

function apply(theme) {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR[theme])
}

export default function Theme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || saved() || system())

  useEffect(() => { apply(theme) }, [theme])

  // поки читачка сама не обрала, тема йде за системою
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!media) return
    const onChange = () => { if (!saved()) setTheme(system()) }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  const dark = theme === 'dark'
  const label = dark ? 'Світла тема' : 'Темна тема'
  function toggle() {
    const next = dark ? 'light' : 'dark'
    try { localStorage.setItem(THEME_KEY, next) } catch { /* не страшно */ }
    setTheme(next)
  }

  return (
    <button type="button" className="home-theme" onClick={toggle} aria-pressed={dark} aria-label={label} title={label}>
      {dark ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
          <path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1Z" />
        </svg>
      )}
    </button>
  )
}
