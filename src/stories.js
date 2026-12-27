// Полиця історій. Порядок тут = порядок гортання на головному екрані.
//
//   id       тека в content/ і ключ у vault.json
//   emblem   'stone' (камінь із чвертей) або 'seal' (запечатана)
//   hidden   true: історії не видно, доки не відкрито хоч одну її главу. Назви тут не пишемо:
//            вона лежить у зашифрованій главі 1 (shelf у шапці) і зʼявляється разом із нею
//   sealed   true: заглушка без глав, просто обіцянка наступної історії
//   trail    де стоять глави на стежці: gap = наскільки далека дорога від
//            попередньої глави (1 = звичайний перехід), y = висота (0 вгорі … 1 внизу)
export const STORIES = [
  {
    id: 'slovo',
    title: 'Слово Вогнища',
    emblem: 'stone',
    trail: [{ y: 0.1 }, { gap: 1, y: 0.85 }, { gap: 1.45, y: 0.3 }, { gap: 0.85, y: 1 }, { gap: 1.25, y: 0 }],
    previews: [1, 2, 3, 4, 5].map((number) => `${import.meta.env.BASE_URL}images/slovo/chapter-${number}.webp`),
  },
  { id: 'k1', emblem: 'stone', hidden: true, trail: [{ y: 0.4 }] },
  { id: 'k2', emblem: 'stone', hidden: true, trail: [{ y: 0.4 }] },
  {
    id: 'next',
    title: 'Далі буде',
    emblem: 'seal',
    sealed: true,
    intro: 'Наступна історія ще під памороззю. Коли настане її час, вона відкриється тут.',
  },
]
