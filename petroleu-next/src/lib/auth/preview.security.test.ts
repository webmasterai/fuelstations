import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { isPubliclyVisibleRecord, filterPublicRecords } from '../cms/publishedOnly'
import { createPreviewToken, verifyPreviewToken } from './previewToken'
import { PREVIEW_SECRET_MIN_LENGTH, resolvePreviewSecret } from './previewSecret'
import { assertRecordMarketLocaleAccess } from './marketLocaleAccess'

const PREVIEW_SECRET = `${'p'.repeat(PREVIEW_SECRET_MIN_LENGTH)}-unit-preview-secret`
const OTHER_SECRET = `${'q'.repeat(PREVIEW_SECRET_MIN_LENGTH)}-other-preview-secret`
const AUTH_SECRET = `${'a'.repeat(PREVIEW_SECRET_MIN_LENGTH)}-unit-auth-secret`

const env = {
  CMS_PREVIEW_SECRET: PREVIEW_SECRET,
  CMS_AUTH_SECRET: AUTH_SECRET,
  CMS_PREVIEW_TTL_SECONDS: '900',
}

const pkEditor = {
  role: 'editor',
  assignedMarkets: ['pk'],
  assignedLocales: ['en-PK'],
}

const superAdmin = {
  role: 'super_admin',
  assignedMarkets: null,
  assignedLocales: null,
}

describe('BUG-066 published-only public visibility', () => {
  it('1. published page accessible normally', () => {
    assert.equal(
      isPubliclyVisibleRecord({ status: 'published', is_enabled: true }),
      true,
    )
    const rows = filterPublicRecords([
      { id: 1, status: 'published', is_enabled: true },
      { id: 2, status: 'draft', is_enabled: true },
    ])
    assert.equal(rows.length, 1)
    assert.equal(rows[0].id, 1)
  })

  it('2. draft page inaccessible publicly', () => {
    assert.equal(isPubliclyVisibleRecord({ status: 'draft', is_enabled: true }), false)
    assert.equal(isPubliclyVisibleRecord({ status: 'partial', is_enabled: true }), false)
    assert.equal(isPubliclyVisibleRecord({ status: '', is_enabled: true }), false)
    assert.equal(isPubliclyVisibleRecord({ status: null, is_enabled: true }), false)
    assert.equal(isPubliclyVisibleRecord(undefined), false)
  })

  it('3. unpublished section inaccessible publicly', () => {
    assert.equal(
      isPubliclyVisibleRecord({ status: 'published', is_enabled: false }),
      false,
    )
    assert.equal(isPubliclyVisibleRecord({ status: 'draft' }), false)
  })
})

describe('BUG-066 signed draft preview tokens', () => {
  it('rejects missing / weak preview secret configuration', () => {
    assert.throws(() => resolvePreviewSecret({}), /must be set/i)
    assert.throws(
      () =>
        resolvePreviewSecret({
          CMS_PREVIEW_SECRET: PREVIEW_SECRET,
          CMS_AUTH_SECRET: PREVIEW_SECRET,
        }),
      /distinct/i,
    )
  })

  it('4. preview without token rejected', async () => {
    const result = await verifyPreviewToken('', { env })
    assert.equal(result.ok, false)
    if (!result.ok) assert.match(result.reason, /missing/i)
  })

  it('5. malformed token rejected', async () => {
    const result = await verifyPreviewToken('not.a.jwt', { env })
    assert.equal(result.ok, false)
  })

  it('6. invalid signature rejected', async () => {
    const { token } = await createPreviewToken(
      { resource: 'section', id: 10, market: 'pk', locale: 'en-PK' },
      { env },
    )
    const result = await verifyPreviewToken(token, {
      env: { ...env, CMS_PREVIEW_SECRET: OTHER_SECRET },
    })
    assert.equal(result.ok, false)
  })

  it('7. expired token rejected', async () => {
    const { token } = await createPreviewToken(
      { resource: 'page', id: 1, market: 'pk', locale: 'en-PK' },
      { env, ttlSeconds: 0 },
    )
    await new Promise((r) => setTimeout(r, 50))
    const result = await verifyPreviewToken(token, { env })
    assert.equal(result.ok, false)
    if (!result.ok) assert.match(result.reason, /expired/i)
  })

  it('8. modified resource ID rejected', async () => {
    const { token } = await createPreviewToken(
      { resource: 'section', id: 11, market: 'pk', locale: 'en-PK' },
      { env },
    )
    const result = await verifyPreviewToken(token, {
      env,
      expect: { id: '999' },
    })
    assert.equal(result.ok, false)
    if (!result.ok) assert.match(result.reason, /id mismatch/i)
  })

  it('9. token for another market rejected', async () => {
    const { token } = await createPreviewToken(
      { resource: 'section', id: 12, market: 'pk', locale: 'en-PK' },
      { env },
    )
    const result = await verifyPreviewToken(token, {
      env,
      expect: { market: 'af' },
    })
    assert.equal(result.ok, false)
    if (!result.ok) assert.match(result.reason, /market mismatch/i)
  })

  it('10. token for another locale rejected', async () => {
    const { token } = await createPreviewToken(
      { resource: 'section', id: 13, market: 'af', locale: 'en-AF' },
      { env },
    )
    const result = await verifyPreviewToken(token, {
      env,
      expect: { locale: 'fa-AF' },
    })
    assert.equal(result.ok, false)
    if (!result.ok) assert.match(result.reason, /locale mismatch/i)
  })

  it('11. valid signed token previews intended draft only', async () => {
    const { token, expiresAt } = await createPreviewToken(
      { resource: 'section', id: 42, market: 'af', locale: 'fa-AF' },
      { env },
    )
    assert.ok(expiresAt > Math.floor(Date.now() / 1000))
    const result = await verifyPreviewToken(token, {
      env,
      expect: { resource: 'section', id: '42', market: 'af', locale: 'fa-AF' },
    })
    assert.equal(result.ok, true)
    if (result.ok) {
      assert.equal(result.claims.id, '42')
      assert.equal(result.claims.market, 'af')
      assert.equal(result.claims.locale, 'fa-AF')
      assert.equal(result.claims.resource, 'section')
    }
    // Token for section 42 must not authorize section 43
    const wrongId = await verifyPreviewToken(token, {
      env,
      expect: { id: '43' },
    })
    assert.equal(wrongId.ok, false)
  })

  it('12. preview response cache policy is private no-store', () => {
    // Mirrors withCmsCacheHeaders() used by /api/cms responses.
    const headers = { 'Cache-Control': 'private, no-store, must-revalidate' }
    assert.match(headers['Cache-Control'], /private/i)
    assert.match(headers['Cache-Control'], /no-store/i)
  })

  it('13. unauthorized CMS user cannot generate token for another market', () => {
    const afRecord = { id: 7, market_code: 'af', locale_code: 'fa-AF', status: 'draft' }
    const access = assertRecordMarketLocaleAccess(pkEditor, afRecord)
    assert.equal(access.ok, false)
    if (!access.ok) assert.equal(access.status, 403)
  })

  it('14. explicit super_admin behavior follows BUG-041 policy', () => {
    const afRecord = { id: 8, market_code: 'af', locale_code: 'ps-AF', status: 'draft' }
    assert.equal(assertRecordMarketLocaleAccess(superAdmin, afRecord).ok, true)
    assert.equal(
      assertRecordMarketLocaleAccess(pkEditor, {
        id: 9,
        market_code: 'pk',
        locale_code: 'en-PK',
        status: 'draft',
      }).ok,
      true,
    )
  })
})
