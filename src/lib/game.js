// Ресурси, зілля й рецепти. Усе, що вона збирає, лежить у state.bag (спільний на всю історію).
export const ITEMS = {
  herb: { name: 'Чебрець', mark: '❦' },
  spirit: { name: 'Оковита', mark: '♁' },
  brain: { name: 'Мозок утопця', mark: '☉' },
  claw: { name: 'Кіготь некера', mark: '☽' },
  dust: { name: 'Срібний пил', mark: '✧' },
  swallow: { name: 'Ластівка', mark: '♥', potion: true, effect: 'ще два удари можна пропустити' },
  thunder: { name: 'Грім', mark: '⚡', potion: true, effect: 'кожен удар удвічі сильніший' },
  cat: { name: 'Кіт', mark: '◉', potion: true, effect: 'слабке місце видно довше' },
}

export const RECIPES = [
  { makes: 'swallow', needs: { herb: 2, spirit: 1 } },
  { makes: 'thunder', needs: { claw: 2, spirit: 1 } },
  { makes: 'cat', needs: { brain: 1, herb: 1 } },
]

export const add = (bag, item, n = 1) => ({ ...bag, [item]: Math.max(0, (bag[item] ?? 0) + n) })
export const canBrew = (bag, recipe) => Object.entries(recipe.needs).every(([item, n]) => (bag[item] ?? 0) >= n)
export function brew(bag, recipe) {
  let next = bag
  for (const [item, n] of Object.entries(recipe.needs)) next = add(next, item, -n)
  return add(next, recipe.makes, 1)
}
