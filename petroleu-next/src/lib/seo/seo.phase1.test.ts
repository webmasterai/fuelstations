/**
 * Focused Phase 1 SEO + market pricing foundation tests (no network).
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { canonicalUrlForPath } from './resolveMarketingMetadata'
import {
  PK_PLANS,
  AF_PLANS,
  PK_CONFIRMED_MONTHLY,
  pricingOffersSchemaAllowed,
  pkPricingCostFaqAnswer,
} from '../../config/pricingSource'
import { PRICING_FAQS } from '../../content/pricingFaqs'
import { isEditorialPlaceholderText } from '../cms/editorialPlaceholders'
import {
  defaultMarketPricingStore,
  marketOffersSchemaAllowed,
  marketYearlySelectable,
  marketHasYearlyPrices,
} from '../cms/marketPricing'

describe('canonicalUrlForPath', () => {
  it('homepage uses apex without trailing slash (Next trailingSlash:false)', () => {
    assert.equal(canonicalUrlForPath('/'), 'https://petroleu.com')
  })
  it('inner paths are self-canonical without trailing slash', () => {
    assert.equal(canonicalUrlForPath('/pricing'), 'https://petroleu.com/pricing')
    assert.equal(canonicalUrlForPath('/af/en/pricing/'), 'https://petroleu.com/af/en/pricing')
  })
  it('strips query/hash via normalizePath behavior', () => {
    assert.equal(canonicalUrlForPath('/pricing?x=1'), 'https://petroleu.com/pricing')
  })
})

describe('pricing source consistency', () => {
  it('PK confirmed monthly amounts are 1999/3999/9999', () => {
    assert.equal(PK_CONFIRMED_MONTHLY.lite, '1999')
    assert.equal(PK_CONFIRMED_MONTHLY.professional, '3999')
    assert.equal(PK_CONFIRMED_MONTHLY.automation, '9999')
    assert.equal(PK_PLANS.find((p) => p.id === 'automation')?.monthly, '9999')
  })
  it('FAQ cost answer uses confirmed PK amounts', () => {
    const ans = pkPricingCostFaqAnswer()
    assert.match(ans, /1,999/)
    assert.match(ans, /3,999/)
    assert.match(ans, /9,999/)
    assert.doesNotMatch(ans, /6,999|11,999/)
    assert.equal(PRICING_FAQS[0].answer, ans)
  })
  it('AF shared book matches approved 4-card amounts (1999/3999/9999)', () => {
    assert.equal(AF_PLANS.find((p) => p.id === 'lite')?.monthly, '1999')
    assert.equal(AF_PLANS.find((p) => p.id === 'professional')?.monthly, '3999')
    assert.equal(AF_PLANS.find((p) => p.id === 'automation')?.monthly, '9999')
    assert.match(String(AF_PLANS.find((p) => p.id === 'multi')?.monthly || ''), /special|custom/i)
    assert.equal(AF_PLANS.length, 4)
    assert.equal(AF_PLANS.find((p) => p.id === 'lite')?.currency, 'PKR')
  })
  it('default market store: PK 9999 automation; AF shared 4-plan book', () => {
    const store = defaultMarketPricingStore()
    assert.equal(store.pk.pricesConfirmed, true)
    assert.equal(store.pk.plans.find((p) => p.id === 'automation')?.monthly, '9999')
    assert.equal(store.pk.plans.find((p) => p.id === 'lite')?.monthly, '1999')
    assert.equal(store.pk.yearlyEnabled, true)
    assert.equal(marketHasYearlyPrices(store.pk), true)
    assert.equal(marketYearlySelectable(store.pk), true)
    assert.equal(store.af.pricesConfirmed, true)
    assert.equal(store.af.currency, 'PKR')
    assert.equal(store.af.plans.length, 4)
    assert.equal(store.af.plans.find((p) => p.id === 'lite')?.monthly, '1999')
    assert.equal(store.af.plans.find((p) => p.id === 'professional')?.monthly, '3999')
    assert.equal(store.af.plans.find((p) => p.id === 'automation')?.monthly, '9999')
    assert.equal(store.af.plans.find((p) => p.id === 'lite')?.yearly, '19990')
    assert.equal(store.af.yearlyEnabled, true)
    assert.equal(marketYearlySelectable(store.af), true)
    assert.equal(marketOffersSchemaAllowed(store.pk), true)
    assert.equal(marketOffersSchemaAllowed(store.af), true)
    assert.equal(pricingOffersSchemaAllowed('pk'), true)
  })
  it('yearly selectable only when enabled AND amounts exist', () => {
    const store = defaultMarketPricingStore()
    const disabled = { ...store.pk, yearlyEnabled: false }
    assert.equal(marketHasYearlyPrices(disabled), true)
    assert.equal(marketYearlySelectable(disabled), false)
    assert.equal(marketYearlySelectable(store.pk), true)
  })
})

describe('AF store-test scrubbing', () => {
  it('flags Persian/Pashto storage-test chrome', () => {
    assert.equal(isEditorialPlaceholderText('تست ذخیره — نرم‌افزار پمپ تیل'), true)
    assert.equal(isEditorialPlaceholderText('د ذخیره ازموینه — د تیل پمپ سافټویر'), true)
    assert.equal(isEditorialPlaceholderText('store test'), true)
    assert.equal(isEditorialPlaceholderText('Petroleu — نرم‌افزار پمپ تیل برای افغانستان'), false)
  })
})
