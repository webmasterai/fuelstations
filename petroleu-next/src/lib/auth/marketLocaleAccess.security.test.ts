import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  assertMarketLocaleAccess,
  assertMarketAccess,
  assertRecordMarketLocaleAccess,
  assertQueryMarketLocaleAccess,
  assertPatchMarketLocaleAccess,
  filterRowsByMarketLocaleAccess,
  hasGlobalMarketLocaleAccess,
  isValidMarketLocalePair,
} from './marketLocaleAccess'

const pkEditor = {
  role: 'editor',
  assignedMarkets: ['pk'],
  assignedLocales: ['en-PK'],
}

const afEnEditor = {
  role: 'editor',
  assignedMarkets: ['af'],
  assignedLocales: ['en-AF'],
}

const superAdmin = {
  role: 'super_admin',
  assignedMarkets: null,
  assignedLocales: null,
}

const missingScope = {
  role: 'editor',
  assignedMarkets: null,
  assignedLocales: null,
}

describe('BUG-041 market/locale authorization', () => {
  it('1. pk/en-PK authorized read works', () => {
    const access = assertMarketLocaleAccess(pkEditor, 'pk', 'en-PK')
    assert.equal(access.ok, true)
    const rows = filterRowsByMarketLocaleAccess(pkEditor, [
      { id: 1, market_code: 'pk', locale_code: 'en-PK' },
      { id: 2, market_code: 'af', locale_code: 'en-AF' },
    ])
    assert.equal(rows.length, 1)
    assert.equal(rows[0].id, 1)
  })

  it('2. pk user cannot read af/en-AF', () => {
    const access = assertMarketLocaleAccess(pkEditor, 'af', 'en-AF')
    assert.equal(access.ok, false)
    if (!access.ok) assert.equal(access.status, 403)
    const record = assertRecordMarketLocaleAccess(pkEditor, {
      id: 9,
      market_code: 'af',
      locale_code: 'en-AF',
    })
    assert.equal(record.ok, false)
  })

  it('3. pk user cannot update AF', () => {
    const existing = { id: 3, market_code: 'af', locale_code: 'fa-AF', title: 'x' }
    const access = assertPatchMarketLocaleAccess(pkEditor, existing, { title: 'y' })
    assert.equal(access.ok, false)
    if (!access.ok) assert.equal(access.status, 403)
  })

  it('4. pk user cannot create AF', () => {
    const access = assertMarketLocaleAccess(pkEditor, 'af', 'fa-AF')
    assert.equal(access.ok, false)
  })

  it('5. af/en-AF cannot modify fa-AF without scope', () => {
    const access = assertRecordMarketLocaleAccess(afEnEditor, {
      market_code: 'af',
      locale_code: 'fa-AF',
    })
    assert.equal(access.ok, false)
  })

  it('6. af/en-AF cannot modify ps-AF without scope', () => {
    const access = assertRecordMarketLocaleAccess(afEnEditor, {
      market_code: 'af',
      locale_code: 'ps-AF',
    })
    assert.equal(access.ok, false)
  })

  it('7. body market tampering rejected', () => {
    // Record is AF; patch tries to claim pk — still denied because existing record is AF.
    const existing = { id: 4, market_code: 'af', locale_code: 'en-AF' }
    const access = assertPatchMarketLocaleAccess(pkEditor, existing, {
      market_code: 'pk',
      locale_code: 'en-PK',
      title: 'tamper',
    })
    assert.equal(access.ok, false)
  })

  it('8. body locale tampering rejected', () => {
    const existing = { id: 5, market_code: 'af', locale_code: 'fa-AF' }
    const access = assertPatchMarketLocaleAccess(afEnEditor, existing, {
      locale_code: 'en-AF',
      title: 'tamper',
    })
    assert.equal(access.ok, false)
  })

  it('9. query tampering rejected', () => {
    const access = assertQueryMarketLocaleAccess(pkEditor, 'af', 'en-AF')
    assert.equal(access.ok, false)
    if (!access.ok) assert.equal(access.status, 403)
  })

  it('10. cross-market resource ID rejected', () => {
    // PK-scoped user loading an AF section id must fail even if they pretend market=pk.
    const recordAccess = assertRecordMarketLocaleAccess(pkEditor, {
      id: 77,
      market_code: 'af',
      locale_code: 'en-AF',
    })
    assert.equal(recordAccess.ok, false)
    // Query lies with market=pk — still must not authorize the AF record.
    const queryOk = assertQueryMarketLocaleAccess(pkEditor, 'pk', 'en-PK')
    assert.equal(queryOk.ok, true)
    assert.equal(recordAccess.ok, false)
  })

  it('11. PATCH cannot move record to unauthorized market', () => {
    const existing = { id: 6, market_code: 'pk', locale_code: 'en-PK' }
    const access = assertPatchMarketLocaleAccess(pkEditor, existing, {
      market_code: 'af',
      locale_code: 'en-AF',
    })
    assert.equal(access.ok, false)
  })

  it('12. PATCH cannot move record to unauthorized locale', () => {
    const existing = { id: 7, market_code: 'af', locale_code: 'en-AF' }
    const access = assertPatchMarketLocaleAccess(afEnEditor, existing, {
      locale_code: 'ps-AF',
    })
    assert.equal(access.ok, false)
  })

  it('13. invalid market/locale pair rejected', () => {
    assert.equal(isValidMarketLocalePair('pk', 'fa-AF'), false)
    assert.equal(isValidMarketLocalePair('pk', 'ps-AF'), false)
    assert.equal(isValidMarketLocalePair('af', 'en-PK'), false)
    const access = assertMarketLocaleAccess(superAdmin, 'pk', 'fa-AF')
    assert.equal(access.ok, false)
    if (!access.ok) assert.equal(access.status, 422)
  })

  it('14. missing scope denied', () => {
    const access = assertMarketLocaleAccess(missingScope, 'pk', 'en-PK')
    assert.equal(access.ok, false)
    if (!access.ok) {
      assert.equal(access.status, 403)
      assert.match(access.message, /missing/i)
    }
    assert.equal(hasGlobalMarketLocaleAccess(missingScope), false)
    assert.equal(hasGlobalMarketLocaleAccess({ role: null }), false)
    assert.equal(hasGlobalMarketLocaleAccess({ role: '' }), false)
  })

  it('15. explicit super_admin behavior works as intended', () => {
    assert.equal(hasGlobalMarketLocaleAccess(superAdmin), true)
    assert.equal(assertMarketLocaleAccess(superAdmin, 'pk', 'en-PK').ok, true)
    assert.equal(assertMarketLocaleAccess(superAdmin, 'af', 'fa-AF').ok, true)
    assert.equal(assertMarketLocaleAccess(superAdmin, 'af', 'ps-AF').ok, true)
    assert.equal(assertMarketAccess(superAdmin, 'pk').ok, true)
    const rows = filterRowsByMarketLocaleAccess(superAdmin, [
      { id: 1, market_code: 'pk', locale_code: 'en-PK' },
      { id: 2, market_code: 'af', locale_code: 'ps-AF' },
    ])
    assert.equal(rows.length, 2)
  })

  it('authorized same-scope PATCH still works', () => {
    const existing = { id: 8, market_code: 'pk', locale_code: 'en-PK', title: 'a' }
    const access = assertPatchMarketLocaleAccess(pkEditor, existing, { title: 'b' })
    assert.equal(access.ok, true)
  })
})
