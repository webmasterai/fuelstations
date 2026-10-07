import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  normalizeRole,
  isCmsUser,
  isSuperAdmin,
  requireCmsRole,
  CMS_ROLE_ALLOWLIST,
} from './roles'

describe('BUG-053 role normalization (deny by default)', () => {
  it('null role is not super_admin', () => {
    assert.equal(normalizeRole(null), null)
    assert.equal(isCmsUser(null), false)
    assert.equal(isSuperAdmin(null), false)
  })

  it('undefined role is not super_admin', () => {
    assert.equal(normalizeRole(undefined), null)
    assert.equal(isCmsUser(undefined), false)
    assert.equal(isSuperAdmin(undefined), false)
  })

  it('empty role is not super_admin', () => {
    assert.equal(normalizeRole(''), null)
    assert.equal(isCmsUser(''), false)
    assert.equal(isSuperAdmin(''), false)
  })

  it('whitespace role is not super_admin', () => {
    assert.equal(normalizeRole('   '), null)
    assert.equal(isCmsUser('\t\n'), false)
    assert.equal(isSuperAdmin('  '), false)
  })

  it('unknown role is not super_admin', () => {
    assert.equal(normalizeRole('not_a_real_role'), null)
    assert.equal(normalizeRole('admin'), null)
    assert.equal(isCmsUser('root'), false)
    assert.equal(isSuperAdmin('administrator'), false)
  })

  it('valid super_admin remains super_admin', () => {
    assert.equal(normalizeRole('super_admin'), 'super_admin')
    assert.equal(isCmsUser('super_admin'), true)
    assert.equal(isSuperAdmin('super_admin'), true)
  })

  it('valid lower-privilege users stay lower privilege', () => {
    for (const role of ['administrator', 'editor', 'translator', 'viewer'] as const) {
      assert.equal(normalizeRole(role), role)
      assert.equal(isCmsUser(role), true)
      assert.equal(isSuperAdmin(role), false)
    }
  })

  it('explicit legacy cms_admin aliases to super_admin only', () => {
    assert.equal(normalizeRole('cms_admin'), 'super_admin')
    assert.equal(isSuperAdmin('cms_admin'), true)
  })

  it('requireCmsRole rejects malformed roles', () => {
    assert.throws(() => requireCmsRole(null), /Invalid or missing CMS role/)
    assert.throws(() => requireCmsRole(''), /Invalid or missing CMS role/)
    assert.throws(() => requireCmsRole('unknown'), /Invalid or missing CMS role/)
    assert.equal(requireCmsRole('editor'), 'editor')
  })

  it('allowlist matches project roles', () => {
    assert.deepEqual([...CMS_ROLE_ALLOWLIST], [
      'super_admin',
      'administrator',
      'editor',
      'translator',
      'viewer',
    ])
  })
})
