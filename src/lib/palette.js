// У кожної глави свій колір рун. Перша горить вогнем, далі золото, зелень і лід.
export const HUES = [
  { name: 'ember', glow: '#f9d28f', mid: '#e58a4e', deep: '#c2542d', rune: '#7a2a0d', edge: '#a94421', halo: '#f6c177', text: '#b04a25' },
  { name: 'gold', glow: '#fdf0b8', mid: '#ecc354', deep: '#c0891c', rune: '#6a4a06', edge: '#a87812', halo: '#f3d67a', text: '#9a6c0c' },
  { name: 'moss', glow: '#e0f1c4', mid: '#97c572', deep: '#4f8c47', rune: '#22481d', edge: '#3f7639', halo: '#b5db93', text: '#3f7639' },
  { name: 'frost', glow: '#dbeefa', mid: '#86b9e0', deep: '#3f7cb4', rune: '#153c61', edge: '#33699c', halo: '#a9d0ee', text: '#33699c' },
]

export const hueFor = (n) => HUES[(n - 1) % HUES.length]

// Фінальна глава: усі кольори разом.
export const ALL_HUES = `conic-gradient(from 225deg, ${HUES.map((h, i) => `${h.mid} ${i * 25}% ${(i + 1) * 25}%`).join(', ')})`
