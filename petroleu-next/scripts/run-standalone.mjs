/**
 * Local production start matching Dockerfile:
 * node server.js from .next/standalone with .next/static + public present.
 */
import { cpSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const standalone = path.join(root, '.next', 'standalone')
const serverJs = path.join(standalone, 'server.js')

/** Load .env.local / .env into process.env without overriding already-set vars. */
function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return
  const text = readFileSync(filePath, 'utf8')
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq <= 0) continue
    const key = trimmed.slice(0, eq).trim()
    let val = trimmed.slice(eq + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    if (process.env[key] === undefined) process.env[key] = val
  }
}
loadEnvFile(path.join(root, '.env.local'))
loadEnvFile(path.join(root, '.env'))

if (!existsSync(serverJs)) {
  console.error('Missing .next/standalone/server.js — run npm run build first.')
  process.exit(1)
}

mkdirSync(path.join(standalone, '.next'), { recursive: true })

const staticSrc = path.join(root, '.next', 'static')
const staticDest = path.join(standalone, '.next', 'static')
const publicSrc = path.join(root, 'public')
const publicDest = path.join(standalone, 'public')

if (!existsSync(staticSrc)) {
  console.error('Missing .next/static — run npm run build first (CSS/JS will 404 without it).')
  process.exit(1)
}
cpSync(staticSrc, staticDest, { recursive: true })

if (!existsSync(publicSrc)) {
  console.error('Missing public/ — required for production assets.')
  process.exit(1)
}
cpSync(publicSrc, publicDest, { recursive: true })

const cssDir = path.join(staticDest, 'css')
if (!existsSync(cssDir)) {
  console.error('Missing .next/static/css after copy — production would render unstyled HTML.')
  process.exit(1)
}

const child = spawn(process.execPath, ['server.js'], {
  cwd: standalone,
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: process.env.NODE_ENV || 'production',
    PORT: process.env.PORT || '3000',
    HOSTNAME: process.env.HOSTNAME || '0.0.0.0',
    CMS_DATA_DIR: process.env.CMS_DATA_DIR || path.join(root, 'storage', 'data'),
    CMS_UPLOAD_DIR: process.env.CMS_UPLOAD_DIR || path.join(root, 'storage', 'uploads'),
  },
})

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal)
  process.exit(code ?? 1)
})
