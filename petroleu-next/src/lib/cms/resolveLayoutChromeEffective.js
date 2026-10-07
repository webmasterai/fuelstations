/**
 * Resolve the effective Header / Footer / Top Bar values currently shown on the
 * frontend for a market+locale, then materialize them into CMS field shapes.
 *
 * Sources (frontend resolution order):
 * 1. layout section row (CMS)
 * 2. same-locale settings
 * 3. locale chrome defaults
 * 4. PK-only company contact defaults (never applied to AF markets)
 */

import {
  LAYOUT_LOGO_URL,
  LAYOUT_LOGO_ALT,
  defaultHeaderData,
  defaultFooterData,
  defaultFooterDescription,
  defaultHeaderTitle,
  defaultFooterTitle,
} from './layoutChromeDefaults.js'

export const PMS_LOGIN_URL = 'https://app.petroleu.com/login'
export const PMS_DEMO_URL = 'https://app.petroleu.com/demo'

/** Pakistan company contact only — never used as AF fallback. */
export const COMPANY_CONTACT = {
  phone: '0325 7865000',
  phone_tel: '+923257865000',
  email: 'sales@petroleu.com',
  address: 'Karachi, Pakistan.',
  facebook_url: 'https://facebook.com/petroleu.com',
  instagram_url: 'https://instagram.com/petroleu.com',
  linkedin_url: 'https://linkedin.com/company/petroleu',
  youtube_url: 'https://youtube.com/@petroleu',
}

function pick(...vals) {
  for (const v of vals) {
    if (v == null) continue
    if (typeof v === 'string' && v.trim() === '') continue
    if (typeof v === 'boolean') return v
    return v
  }
  return ''
}

function asData(row) {
  if (row?.data && typeof row.data === 'object' && !Array.isArray(row.data)) return row.data
  return {}
}

function isPakistan(market) {
  return market === 'pk'
}

/**
 * @param {Record<string, string>} settingsMap flat settings key→value for one locale
 */
export function resolveEffectiveHeader(market, locale, headerRow, settingsMap = {}) {
  const d = asData(headerRow)
  const defaults = defaultHeaderData(market, locale)
  const s = settingsMap || {}
  const pk = isPakistan(market)

  const brand = pick(s.site_name, defaults.brand_name, d.brand_name, headerRow?.title, 'Petroleu')
  const phone = pick(d.phone, s.phone, defaults.phone, pk ? COMPANY_CONTACT.phone : '')
  const phoneTel = pick(
    d.phone_tel,
    s.phone_tel,
    defaults.phone_tel,
    pk ? COMPANY_CONTACT.phone_tel : '',
  )
  const email = pick(
    d.email,
    s.sales_email,
    s.contact_email,
    s.primary_email,
    defaults.email,
    pk ? COMPANY_CONTACT.email : '',
  )

  return {
    title: brand,
    image_url: pick(headerRow?.image_url, LAYOUT_LOGO_URL),
    image_alt: pick(headerRow?.image_alt, d.brand_name, brand, LAYOUT_LOGO_ALT),
    image_media_id: headerRow?.image_media_id ?? d.image_media_id ?? null,
    is_enabled: headerRow?.is_enabled !== false,
    data: {
      brand_name: brand,
      top_bar_enabled: d.top_bar_enabled !== false && defaults.top_bar_enabled !== false,
      top_bar_left_text: pick(
        d.top_bar_left_text,
        s.announcement_text,
        defaults.top_bar_left_text,
      ),
      phone_label: pick(d.phone_label, s.ui_phone_label, defaults.phone_label, 'Phone'),
      phone,
      phone_tel: phoneTel,
      email_label: pick(d.email_label, s.ui_email_label, defaults.email_label, 'Email'),
      email,
      login_label: pick(d.login_label, s.ui_login, defaults.login_label, 'Login'),
      login_url: pick(d.login_url, defaults.login_url, PMS_LOGIN_URL),
      cta_label: pick(d.cta_label, s.ui_see_demo, defaults.cta_label, 'See it in Action'),
      cta_url: pick(d.cta_url, defaults.cta_url, PMS_DEMO_URL),
      cta_enabled: d.cta_enabled !== false,
      trial_label: pick(d.trial_label, s.ui_start_trial, defaults.trial_label, 'Start Free Trial'),
      trial_url: pick(d.trial_url, defaults.trial_url, '/contact'),
      resources_label: pick(d.resources_label, s.ui_resources, defaults.resources_label, 'Resources'),
      image_media_id: headerRow?.image_media_id ?? d.image_media_id ?? null,
    },
  }
}

/**
 * @param {Record<string, string>} settingsMap
 */
export function resolveEffectiveFooter(market, locale, footerRow, settingsMap = {}) {
  const d = asData(footerRow)
  const defaults = defaultFooterData(market, locale)
  const s = settingsMap || {}
  const pk = isPakistan(market)

  const brand = pick(s.site_name, defaults.brand_name, d.brand_name, footerRow?.title, 'Petroleu')
  const description = pick(
    footerRow?.description,
    s.footer_description,
    s.site_tagline,
    defaultFooterDescription(market, locale),
  )

  return {
    title: brand,
    description,
    image_url: pick(footerRow?.image_url, LAYOUT_LOGO_URL),
    image_alt: pick(footerRow?.image_alt, d.brand_name, brand, LAYOUT_LOGO_ALT),
    image_media_id: footerRow?.image_media_id ?? d.image_media_id ?? null,
    is_enabled: footerRow?.is_enabled !== false,
    data: {
      brand_name: brand,
      phone: pick(d.phone, s.phone, defaults.phone, pk ? COMPANY_CONTACT.phone : ''),
      phone_tel: pick(
        d.phone_tel,
        s.phone_tel,
        defaults.phone_tel,
        pk ? COMPANY_CONTACT.phone_tel : '',
      ),
      email: pick(
        d.email,
        s.sales_email,
        s.contact_email,
        s.primary_email,
        defaults.email,
        pk ? COMPANY_CONTACT.email : '',
      ),
      // Never fall back to address_pk on non-PK markets
      address: pick(
        d.address,
        s.address,
        pk ? s.address_pk : '',
        defaults.address,
        pk ? COMPANY_CONTACT.address : '',
      ),
      facebook_url: pick(
        d.facebook_url,
        s.facebook_url,
        defaults.facebook_url,
        pk ? COMPANY_CONTACT.facebook_url : '',
      ),
      instagram_url: pick(
        d.instagram_url,
        s.instagram_url,
        defaults.instagram_url,
        pk ? COMPANY_CONTACT.instagram_url : '',
      ),
      linkedin_url: pick(
        d.linkedin_url,
        s.linkedin_url,
        defaults.linkedin_url,
        pk ? COMPANY_CONTACT.linkedin_url : '',
      ),
      youtube_url: pick(
        d.youtube_url,
        s.youtube_url,
        defaults.youtube_url,
        pk ? COMPANY_CONTACT.youtube_url : '',
      ),
      footer_credit: pick(d.footer_credit, s.footer_credit, defaults.footer_credit),
      copyright_text: pick(d.copyright_text, defaults.copyright_text, '© {year} {site}. All rights reserved.'),
      heading_product: pick(d.heading_product, s.ui_product, defaults.heading_product, 'Product'),
      heading_resources: pick(d.heading_resources, s.ui_resources, defaults.heading_resources, 'Resources'),
      heading_company: pick(d.heading_company, s.ui_company, defaults.heading_company, 'Company'),
      heading_legal: pick(d.heading_legal, s.ui_legal, defaults.heading_legal, 'Legal'),
      language_label: pick(d.language_label, defaults.language_label, 'Language & Region'),
      about_label: pick(d.about_label, s.ui_about_us, defaults.about_label, 'About Us'),
      contact_label: pick(d.contact_label, s.ui_contact, defaults.contact_label, 'Contact'),
      login_label: pick(d.login_label, s.ui_login, defaults.login_label, 'Login'),
      get_started_label: pick(
        d.get_started_label,
        s.ui_get_started,
        s.ui_start_trial,
        defaults.get_started_label,
        'Get Started',
      ),
      privacy_label: pick(d.privacy_label, s.ui_privacy_policy, defaults.privacy_label, 'Privacy Policy'),
      terms_label: pick(d.terms_label, defaults.terms_label),
      refund_label: pick(d.refund_label, defaults.refund_label),
      admin_login_label: pick(
        d.admin_login_label,
        s.ui_admin_login,
        defaults.admin_login_label,
        'Admin Login',
      ),
      image_media_id: footerRow?.image_media_id ?? d.image_media_id ?? null,
    },
  }
}

/**
 * Apply effective header onto a live section row (mutates).
 * Only fills empty fields — never overwrites non-empty CMS values.
 * Returns changed boolean.
 */
export function applyEffectiveHeaderToRow(row, market, locale, settingsMap) {
  const eff = resolveEffectiveHeader(market, locale, row, settingsMap)
  const before = JSON.stringify({
    title: row.title,
    image_url: row.image_url,
    image_alt: row.image_alt,
    data: row.data,
  })
  const prevData =
    typeof row.data === 'object' && row.data && !Array.isArray(row.data) ? { ...row.data } : {}

  if (!row.title) row.title = eff.title
  if (!row.image_url) row.image_url = eff.image_url
  if (!row.image_alt) row.image_alt = eff.image_alt
  if (row.image_media_id == null && eff.image_media_id != null) {
    row.image_media_id = eff.image_media_id
  }

  // Fill only empty data keys; never inject empty strings over existing or wipe other locales
  const nextData = { ...prevData }
  for (const [k, v] of Object.entries(eff.data || {})) {
    const cur = nextData[k]
    if (cur != null && cur !== '') continue
    if (v == null || v === '') continue
    nextData[k] = v
  }
  row.data = nextData
  row.updated_at = new Date().toISOString()
  const after = JSON.stringify({
    title: row.title,
    image_url: row.image_url,
    image_alt: row.image_alt,
    data: row.data,
  })
  return before !== after
}

export function applyEffectiveFooterToRow(row, market, locale, settingsMap) {
  const eff = resolveEffectiveFooter(market, locale, row, settingsMap)
  const before = JSON.stringify({
    title: row.title,
    description: row.description,
    image_url: row.image_url,
    image_alt: row.image_alt,
    data: row.data,
  })
  const prevData =
    typeof row.data === 'object' && row.data && !Array.isArray(row.data) ? { ...row.data } : {}

  if (!row.title) row.title = eff.title
  if (!row.description) row.description = eff.description
  if (!row.image_url) row.image_url = eff.image_url
  if (!row.image_alt) row.image_alt = eff.image_alt
  if (row.image_media_id == null && eff.image_media_id != null) {
    row.image_media_id = eff.image_media_id
  }

  const nextData = { ...prevData }
  for (const [k, v] of Object.entries(eff.data || {})) {
    const cur = nextData[k]
    if (cur != null && cur !== '') continue
    if (v == null || v === '') continue
    nextData[k] = v
  }
  row.data = nextData
  row.updated_at = new Date().toISOString()
  return (
    before !==
    JSON.stringify({
      title: row.title,
      description: row.description,
      image_url: row.image_url,
      image_alt: row.image_alt,
      data: row.data,
    })
  )
}

export { defaultHeaderTitle, defaultFooterTitle, LAYOUT_LOGO_URL, LAYOUT_LOGO_ALT }
