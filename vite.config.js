import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Запобіжник: збірка з чернетками на хостинг не піде.
const vault = JSON.parse(readFileSync(new URL('./src/data/vault.json', import.meta.url), 'utf8'))
if (process.env.CI && vault.drafts) {
  throw new Error('vault.json зібрано з чернетками. Запусти `npm run encrypt` і закоміть ще раз.')
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
})
