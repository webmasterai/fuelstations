import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import path from 'path'
import {
  validateUploadFileName,
  validateUploadBuffer,
  isPathInsideUploadRoot,
  MAX_IMAGE_UPLOAD_BYTES,
} from './uploadSecurity'

describe('uploadSecurity', () => {
  it('rejects path traversal filenames', () => {
    assert.equal(validateUploadFileName('../etc/passwd.png').ok, false)
    assert.equal(validateUploadFileName('..\\windows\\system32\\x.png').ok, false)
  })

  it('rejects executable and double-extension attacks', () => {
    assert.equal(validateUploadFileName('shell.php').ok, false)
    assert.equal(validateUploadFileName('shell.exe.png').ok, false)
    assert.equal(validateUploadFileName('note.svg').ok, false)
    assert.equal(validateUploadFileName('page.html').ok, false)
  })

  it('accepts allowed image extensions', () => {
    const r = validateUploadFileName('hero.photo.png')
    assert.equal(r.ok, true)
    if (r.ok) assert.equal(r.ext, '.png')
  })

  it('rejects content that does not match extension', () => {
    const meta = validateUploadFileName('fake.png')
    assert.equal(meta.ok, true)
    if (!meta.ok) return
    const jpegHeader = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])
    const r = validateUploadBuffer(jpegHeader, meta)
    assert.equal(r.ok, false)
  })

  it('accepts real PNG magic bytes', () => {
    const meta = validateUploadFileName('ok.png')
    assert.equal(meta.ok, true)
    if (!meta.ok) return
    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ])
    const r = validateUploadBuffer(png, meta)
    assert.equal(r.ok, true)
    if (r.ok) assert.equal(r.mime, 'image/png')
  })

  it('enforces size limit', () => {
    const meta = validateUploadFileName('big.png')
    assert.equal(meta.ok, true)
    if (!meta.ok) return
    const header = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ])
    const oversized = Buffer.concat([header, Buffer.alloc(MAX_IMAGE_UPLOAD_BYTES)])
    const r = validateUploadBuffer(oversized, meta)
    assert.equal(r.ok, false)
    if (!r.ok) assert.equal(r.status, 413)
  })

  it('confines paths under upload root', () => {
    const root = path.resolve('/app/storage/uploads')
    assert.equal(isPathInsideUploadRoot(path.join(root, 'a.png'), root), true)
    assert.equal(isPathInsideUploadRoot(path.resolve(root, '..', 'data', 'users.json'), root), false)
  })
})
