import { ITEMS, RECIPES, canBrew } from '../lib/game.js'

// Стіл алхіміка: торба і рецепти. Зілля варяться з того, що зібрано в побічних стежках.
export default function Camp({ bag, onBrew, onExit }) {
  const owned = Object.entries(bag).filter(([, n]) => n > 0)
  return (
    <main className="camp h-screen-safe">
      <header className="camp-head">
        <button type="button" onClick={onExit} aria-label="До мапи">←</button>
        <h1>Інвентар</h1>
      </header>
      <div className="camp-body">
        <section>
          <h2>У торбі</h2>
          {owned.length === 0 ? <p className="camp-empty">Поки порожньо. Ресурси трапляються в побічних стежках: у кімнатах і після сутичок.</p> : (
            <ul className="camp-bag">{owned.map(([id, n]) => (
              <li key={id} className={ITEMS[id]?.potion ? 'is-potion' : ''}><span aria-hidden>{ITEMS[id]?.mark ?? '◆'}</span>{ITEMS[id]?.name ?? id}<b>×{n}</b></li>
            ))}</ul>
          )}
        </section>
        <section>
          <h2>Рецепти</h2>
          <ul className="camp-recipes">{RECIPES.map((recipe) => {
            const ok = canBrew(bag, recipe)
            const potion = ITEMS[recipe.makes]
            return (
              <li key={recipe.makes}>
                <p className="camp-potion"><span aria-hidden>{potion.mark}</span>{potion.name}</p>
                <p className="camp-effect">{potion.effect}</p>
                <p className="camp-needs">{Object.entries(recipe.needs).map(([id, n]) => (
                  <span key={id} className={(bag[id] ?? 0) >= n ? 'is-ok' : ''}>{ITEMS[id].name} {bag[id] ?? 0}/{n}</span>
                ))}</p>
                <span className="reader-ending-slab"><button type="button" disabled={!ok} onClick={() => onBrew(recipe)}>Зварити</button></span>
              </li>
            )
          })}</ul>
        </section>
      </div>
    </main>
  )
}
