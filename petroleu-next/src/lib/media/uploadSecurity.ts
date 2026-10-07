/**
 * Media upload hardening: extension allowlist, magic-byte sniffing,
 * size limits, and upload-directory confinement.
 */

import path from 'path'

export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024
export const MAX_VIDEO_UPLOAD_BYTES = 100 * 1024 * 1024
export const MAX_PDF_UPLOAD_BYTES = 20 * 1024 * 1024

const ALLOWED_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.mp4', '.pdf'])

/** Dangerous intermediate extensions (double-extension attacks). */
const DANGEROUS_EXT = new Set([
  '.exe',
  '.bat',
  '.cmd',
  '.com',
  '.msi',
  '.scr',
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.tsx',
  '.jsx',
  '.php',
  '.phtml',
  '.asp',
  '.aspx',
  '.jsp',
  '.cgi',
  '.pl',
  '.py',
  '.rb',
  '.sh',
  '.bash',
  '.ps1',
  '.vbs',
  '.htaccess',
  '.html',
  '.htm',
  '.shtml',
  '.svg',
  '.xml',
])

export type UploadValidationOk = {
  ok: true
  ext: string
  mime: string
  safeBaseName: string
  maxBytes: number
}

export type UploadValidationErr = {
  ok: false
  message: string
  status: number
}

export type UploadValidationResult = UploadValidationOk | UploadValidationErr

function maxBytesForExt(ext: string): number {
  if (ext === '.mp4') return MAX_VIDEO_UPLOAD_BYTES
  if (ext === '.pdf') return MAX_PDF_UPLOAD_BYTES
  return MAX_IMAGE_UPLOAD_BYTES
}

function sniffMime(buf: Buffer): string | null {
  if (buf.length >= 8) {
    // PNG
    if (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    ) {
      return 'image/png'
    }
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg'
  }
  if (
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp'
  }
  if (buf.length >= 6) {
    const gif = buf.toString('ascii', 0, 6)
    if (gif === 'GIF87a' || gif === 'GIF89a') return 'image/gif'
  }
  // ISO BMFF / MP4 family (ftyp box at offset 4)
  if (buf.length >= 8 && buf.toString('ascii', 4, 8) === 'ftyp') {
    return 'video/mp4'
  }
  if (buf.length >= 5 && buf.toString('ascii', 0, 5) === '%PDF-') {
    return 'application/pdf'
  }
  return null
}

const EXT_TO_MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.pdf': 'application/pdf',
}

/**
 * Sanitize original filename and validate extension / double-extension risks.
 * Does not write files.
 */
export function validateUploadFileName(originalName: string): UploadValidationResult {
  const raw = String(originalName || '')
  // Reject traversal / absolute-path shapes before any sanitization.
  if (
    !raw ||
    raw.includes('..') ||
    raw.includes('/') ||
    raw.includes('\\') ||
    raw.includes('\0')
  ) {
    return { ok: false, message: 'Invalid filename', status: 422 }
  }
  const cleaned = raw.replace(/[^a-zA-Z0-9._-]/g, '_')
  if (!cleaned || cleaned === '.' || cleaned === '..' || cleaned.includes('..')) {
    return { ok: false, message: 'Invalid filename', status: 422 }
  }

  const lower = cleaned.toLowerCase()
  const parts = lower.split('.').filter(Boolean)
  if (parts.length < 2) {
    return { ok: false, message: 'Unsupported file type', status: 422 }
  }

  // Reject dangerous intermediate segments (e.g. file.php.png, shell.exe.jpg)
  for (let i = 0; i < parts.length - 1; i++) {
    if (DANGEROUS_EXT.has(`.${parts[i]}`)) {
      return { ok: false, message: 'Unsupported file type', status: 422 }
    }
  }

  const ext = `.${parts[parts.length - 1]}`
  if (!ALLOWED_EXT.has(ext)) {
    return { ok: false, message: 'Unsupported file type', status: 422 }
  }

  return {
    ok: true,
    ext,
    mime: EXT_TO_MIME[ext],
    safeBaseName: cleaned,
    maxBytes: maxBytesForExt(ext),
  }
}

/** Validate buffer size + magic bytes against declared extension. */
export function validateUploadBuffer(
  buf: Buffer,
  meta: UploadValidationOk,
): UploadValidationResult {
  if (!buf.length) {
    return { ok: false, message: 'Empty file', status: 422 }
  }
  if (buf.length > meta.maxBytes) {
    return { ok: false, message: 'File too large', status: 413 }
  }
  const sniffed = sniffMime(buf)
  if (!sniffed) {
    return { ok: false, message: 'Unrecognized file content', status: 422 }
  }
  const expected = EXT_TO_MIME[meta.ext]
  // jpeg aliases
  const okMime =
    sniffed === expected ||
    (expected === 'image/jpeg' && sniffed === 'image/jpeg') ||
    (meta.ext === '.mp4' && sniffed === 'video/mp4')
  if (!okMime) {
    return { ok: false, message: 'File content does not match extension', status: 422 }
  }
  return { ...meta, mime: sniffed }
}

/** Ensure resolved path stays under upload root. */
export function isPathInsideUploadRoot(resolvedPath: string, uploadRoot: string): boolean {
  const root = path.resolve(uploadRoot)
  const target = path.resolve(resolvedPath)
  return target === root || target.startsWith(root + path.sep)
}
