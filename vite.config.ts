import { execSync } from 'node:child_process'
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

function stampDistSw(dataVersion: string): Plugin {
  return {
    name: 'stamp-dist-sw',
    apply: 'build',
    closeBundle() {
      const swPath = resolve(__dirname, 'dist/sw.js')
      if (!existsSync(swPath)) return
      const indexPath = resolve(__dirname, 'dist/index.html')
      const manifestPath = resolve(__dirname, 'dist/manifest.webmanifest')
      const indexHtml = existsSync(indexPath) ? readFileSync(indexPath, 'utf-8') : ''
      const manifestJson = existsSync(manifestPath) ? readFileSync(manifestPath, 'utf-8') : ''
      const version = createHash('sha256')
        .update(dataVersion)
        .update(':')
        .update(indexHtml)
        .update(':')
        .update(manifestJson)
        .digest('hex')
        .slice(0, 12)
      const raw = readFileSync(swPath, 'utf-8')
      if (!raw.includes('__WKG_CACHE_VERSION__')) {
        console.warn('[stamp-sw] placeholder __WKG_CACHE_VERSION__ not found in dist/sw.js')
        return
      }
      writeFileSync(swPath, raw.replaceAll('__WKG_CACHE_VERSION__', version), 'utf-8')
      console.log(`[stamp-sw] stamped dist/sw.js with version ${version}`)
    },
  }
}

function computeAppVersion(): string {
  const bj = new Date(Date.now() + 8 * 60 * 60 * 1000)
  const y = bj.getUTCFullYear()
  const m = String(bj.getUTCMonth() + 1).padStart(2, '0')
  const d = String(bj.getUTCDate()).padStart(2, '0')
  const hh = String(bj.getUTCHours()).padStart(2, '0')
  const mm = String(bj.getUTCMinutes()).padStart(2, '0')
  return `${y}${m}${d}_${hh}${mm}`
}

function computeAppCommit(): string {
  const envSha = process.env.CF_PAGES_COMMIT_SHA?.trim()
  if (envSha) return envSha.slice(0, 7)
  try {
    return execSync('git rev-parse --short=7 HEAD', {
      cwd: __dirname,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim()
      .slice(0, 7)
  } catch {
    return ''
  }
}

function emitDistVersionJson(version: string, commit: string): Plugin {
  return {
    name: 'emit-dist-version-json',
    apply: 'build',
    closeBundle() {
      const distDir = resolve(__dirname, 'dist')
      if (!existsSync(distDir)) return
      const payload = JSON.stringify({ version, commit })
      writeFileSync(join(distDir, 'version.json'), payload, 'utf-8')
      console.log(`[emit-version] wrote dist/version.json (version=${version}, commit=${commit || 'none'})`)
    },
  }
}

const dataVersion = computeDataVersion()
const appVersion = computeAppVersion()
const appCommit = computeAppCommit()

export default defineConfig({
  define: {
    __DATA_VERSION__: JSON.stringify(dataVersion),
    __APP_VERSION__: JSON.stringify(appVersion),
    __APP_COMMIT__: JSON.stringify(appCommit),
  },
  plugins: [
    react(),
    tailwindcss(),
    minifyDistDataJson(),
    stampDistSw(dataVersion),
    emitDistVersionJson(appVersion, appCommit),
  ],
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
