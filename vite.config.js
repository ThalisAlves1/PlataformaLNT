import { randomUUID } from 'node:crypto'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const releaseId = randomUUID()

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'lnt-release',
      apply: 'build',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'version.json',
          source: JSON.stringify({ version: releaseId }),
        })
      },
    },
  ],
  define: { __LNT_RELEASE__: JSON.stringify(releaseId) },
  build: { outDir: 'dist', emptyOutDir: true },
})
