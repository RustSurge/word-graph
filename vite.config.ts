import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function computeDataVersion(): string {
  const dataDir = resolve(__dirname, 'public/data')
  if (!existsSync(dataDir)) return 'dev'
  const hash = createHash('sha256')
  const files = readdirSync(dataDir)
    .filter((f) => f.endsWith('.json'))
    .sort()
  for (const file of files) {
    hash.update(file)
    hash.update(readFileSync(join(dataDir, file)))
  }
  return hash.digest('hex').slice(0, 10)
}

function minifyDistDataJson(): Plugin {
  return {
    name: 'minify-dist-data-json',
    apply: 'build',
    closeBundle() {
      const distDataDir = resolve(__dirname, 'dist/data')
      if (!existsSync(distDataDir)) return
      let savedBytes = 0
      const files = readdirSync(distDataDir).filter((f) => f.endsWith('.json'))
      for (const file of files) {
        const fullPath = join(distDataDir, file)
        const raw = readFileSync(fullPath, 'utf-8')
        const min = JSON.stringify(JSON.parse(raw))
        savedBytes += Buffer.byteLength(raw, 'utf-8') - Buffer.byteLength(min, 'utf-8')
        writeFileSync(fullPath, min, 'utf-8')
      }
      if (files.length > 0) {
        console.log(
          `[minify-dist-data-json] minified ${files.length} files, saved ${(savedBytes / 1024 / 1024).toFixed(2)} MB`
        )
      }
    },
  }
}

export default defineConfig({
  define: {
    __DATA_VERSION__: JSON.stringify(computeDataVersion()),
  },
  plugins: [react(), tailwindcss(), minifyDistDataJson()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          graph: ['cytoscape'],
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8788',
        changeOrigin: true,
      },
    },
  },
})
