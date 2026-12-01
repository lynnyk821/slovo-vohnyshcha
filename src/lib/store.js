// Усе, що памʼятає браузер: ключі відкритих глав, вибори, де зупинилась.
const KEY = 'slovo-vohnyshcha:v1'

const empty = () => ({ keys: {}, choices: {}, pos: {}, done: {}, hintSeen: false })

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...empty(), ...JSON.parse(raw) }
  } catch {
    /* сховище недоступне: працюємо в памʼяті */
  }
  return empty()
}

export function saveState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* нічого страшного: коди можна ввести ще раз */
  }
}

export function clearState() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
  return empty()
}
