import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

// Знайомство з головним екраном: при першому відкритті по черзі підсвічує, що де лежить.
// Тап будь-де веде далі, «Пропустити» закриває. Сам показується один раз на пристрої,
// а потім його можна викликати кнопкою «?» у куті (startTour).
const KEY = 'slovo-vohnyshcha:tour'
const seen = () => { try { return localStorage.getItem(KEY) === 'done' } catch { return true } }
const remember = () => { try { localStorage.setItem(KEY, 'done') } catch { /* не страшно */ } }

const EVENT = 'slovo:tour'
export const startTour = () => window.dispatchEvent(new Event(EVENT))

const visible = (el) => {
  if (!el) return false
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight
}

// Тексти збираються в момент показу: звук і тема можуть бути будь-якими.
const STEPS = [
  {
    target: '.rune-tablet',
    title: 'Дошка для рун',
    text: () => 'Сюди вписуй руни: код із восьми знаків. Кожен код відкриває нову главу.',
  },
  {
    target: '.journey-scroll',
    title: 'Стежка глав',
    text: () => {
      const map = document.querySelector('.journey-scroll')
      const more = map?.classList.contains('is-vertical') ? ' Її можна гортати вниз.' : map && map.scrollWidth > map.clientWidth + 2 ? ' Її можна гортати вбік.' : ''
      return `Відкриті глави кольорові, закриті чекають під замком. Торкнись глави, щоб читати.${more}`
    },
  },
  {
    target: '.home-sound',
    title: 'Музика',
    text: () => (document.querySelector('.home-sound')?.classList.contains('is-off')
      ? 'Зараз вона вимкнена. Торкнись, щоб увімкнути.'
      : 'Зараз вона грає. Торкнись, щоб вимкнути.'),
  },
  {
    target: '.home-theme',
    title: 'Тема',
    text: () => (document.documentElement.dataset.theme === 'dark'
      ? 'Зараз тема темна. Торкнись, щоб зробити світлою.'
      : 'Зараз тема світла. Торкнись, щоб зробити темною.'),
  },
  {
    target: '.home-camp',
    title: 'Інвентар',
    text: () => 'Тут лежить усе, що знайдеш на побічних стежках, і тут варяться зілля.',
  },
  {
    target: '.home-help',
    title: 'Підказки',
    text: () => 'Якщо щось забудеш, торкнись знака питання, і ці підказки з\'являться знову.',
  },
  {
    target: '.home-stories',
    title: 'Історії',
    text: () => 'Тут перемикаються історії.',
  },
]

export default function Tour() {
  const [steps, setSteps] = useState(null)
  const [index, setIndex] = useState(0)
  const [box, setBox] = useState(null)
  const card = useRef(null)
  const [cardSize, setCardSize] = useState({ w: 0, h: 0 })

  const begin = useCallback(() => {
    const ready = STEPS.filter((step) => visible(document.querySelector(step.target)))
    if (!ready.length) return
    setIndex(0)
    setSteps(ready)
  }, [])

  // мапа й дошка мають спершу проявитись
  useEffect(() => {
    if (seen()) return
    const t = setTimeout(begin, 1100)
    return () => clearTimeout(t)
  }, [begin])

  useEffect(() => {
    window.addEventListener(EVENT, begin)
    return () => window.removeEventListener(EVENT, begin)
  }, [begin])

  const step = steps?.[index]
  const measure = useCallback(() => {
    const el = step && document.querySelector(step.target)
    if (!el) return setBox(null)
    const r = el.getBoundingClientRect()
    const pad = r.width < 60 ? 5 : 8
    setBox({ x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2, round: r.width < 60 })
  }, [step])

  useLayoutEffect(() => {
    measure()
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true) }
  }, [measure])

  useLayoutEffect(() => {
    if (card.current) setCardSize({ w: card.current.offsetWidth, h: card.current.offsetHeight })
  }, [step, box])

  const close = useCallback(() => { remember(); setSteps(null) }, [])
  const next = useCallback(() => {
    if (!steps) return
    if (index + 1 >= steps.length) close()
    else setIndex((i) => i + 1)
  }, [steps, index, close])

  useEffect(() => {
    if (!steps) return
    const onKey = (e) => {
      if (e.key === 'Escape') close()
      else if (e.key === 'Enter' || e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); next() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [steps, next, close])

  if (!steps || !step || !box) return null

  // підказка стає з того боку від підсвіченого, де більше місця; якщо ніде не влазить, то поверх нього
  const vw = window.innerWidth
  const vh = window.innerHeight
  const gap = 14
  const below = vh - (box.y + box.h)
  const above = box.y
  let top
  if (Math.max(below, above) >= cardSize.h + gap + 8) top = below >= above ? box.y + box.h + gap : box.y - gap - cardSize.h
  else top = Math.min(vh - cardSize.h - 12, Math.max(12, box.y + box.h - cardSize.h - 16))
  const left = Math.min(vw - cardSize.w - 12, Math.max(12, box.x + box.w / 2 - cardSize.w / 2))
  const last = index + 1 >= steps.length

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label="Знайомство з екраном" onClick={next}>
      <span className={`tour-hole ${box.round ? 'is-round' : ''}`} style={{ left: box.x, top: box.y, width: box.w, height: box.h }} aria-hidden />
      <div ref={card} key={index} className="tour-card" style={{ left, top, visibility: cardSize.w ? 'visible' : 'hidden' }} onClick={(e) => e.stopPropagation()}>
        <p className="tour-title">{step.title}</p>
        <p className="tour-text" aria-live="polite">{step.text()}</p>
        <div className="tour-actions">
          <span className="tour-dots" aria-label={`Крок ${index + 1} з ${steps.length}`}>
            {steps.map((s, i) => <i key={s.target} className={i === index ? 'is-on' : ''} />)}
          </span>
          {!last && <button type="button" className="tour-skip" onClick={close}>Пропустити</button>}
          <button type="button" className="tour-next" onClick={next} autoFocus>{last ? 'Зрозуміло' : 'Далі'}</button>
        </div>
      </div>
    </div>
  )
}
