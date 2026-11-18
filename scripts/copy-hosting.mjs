import { copyFileSync, cpSync, mkdirSync } from 'node:fs'

const spaRoutes = ['login', 'usuario', 'admin']

mkdirSync('dist/.openai', { recursive: true })
cpSync('.openai/hosting.json', 'dist/.openai/hosting.json')

for (const route of spaRoutes) {
  mkdirSync(`dist/${route}`, { recursive: true })
  copyFileSync('dist/index.html', `dist/${route}/index.html`)
}

// Fallback usado por provedores de hospedagem estática que servem 404.html.
copyFileSync('dist/index.html', 'dist/404.html')
