// Усе, що памʼятає браузер: ключі відкритих глав, вибори, де зупинилась.
const KEY = 'slovo-vohnyshcha:v1'

// bag: ресурси й зілля; taken: забрані речі; won: виграні бої
const empty = () => ({ keys: {}, choices: {}, pos: {}, done: {}, lastRead: {}, hintSeen: false, bag: {}, taken: {}, won: {} })

// Раніше історія була одна, і ключі були просто номерами глав.
function migrate(state) {
  for (const field of ['keys', 'pos', 'done']) {
    const out = {}
    for (const [k, v] of Object.entries(state[field] ?? {})) out[/^\d+$/.test(k) ? `slovo:${k}` : k] = v
    state[field] = out
  }
  return state
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return migrate({ ...empty(), ...JSON.parse(raw) })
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
