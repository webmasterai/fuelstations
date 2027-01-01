/**
 * Default Header / Footer / Top Bar CMS content per market+locale.
 * Used by admin auto-create and seed scripts. Exact locale only — no cross-locale merge.
 *
 * Contact isolation: never put Pakistan phone/email/address into AF defaults.
 * Missing AF contact fields stay empty so materialize/CMS cannot silently leak PK data.
 */

export const LAYOUT_LOGO_URL = '/media/fuelstation-logo.png'
export const LAYOUT_ICON_URL = '/media/fuelstation-icon.png'
export const LAYOUT_LOGO_ALT = 'FuelStation'

const PK_CONTACT = {
  phone: '',
  phone_tel: '',
  email: 'sales@petroleu.com',
  address: '',
}

/** Afghanistan contacts — empty until CMS/settings provide market-specific values. */
const AF_CONTACT = {
  phone: '',
  phone_tel: '',
  email: '',
  address: '',
}

/** @type {Record<string, object>} */
const HEADER_BY_LOCALE = {
  'pk|en-PK': {
    brand_name: 'FuelStation',
    top_bar_enabled: true,
    top_bar_left_text: 'FuelStation — Modern Petrol Pump Software',
    phone_label: 'Phone',
    phone: PK_CONTACT.phone,
    phone_tel: PK_CONTACT.phone_tel,
    email_label: 'Email',
    email: PK_CONTACT.email,
    login_label: 'Login',
    login_url: 'https://app.petroleu.com/login',
    cta_label: 'See it in Action',
    cta_url: 'https://app.petroleu.com/demo',
    cta_enabled: true,
    trial_label: 'Start Free Trial',
    trial_url: '/contact',
    resources_label: 'Resources',
  },
  'af|en-AF': {
    brand_name: 'FuelStation',
    top_bar_enabled: true,
    top_bar_left_text: 'FuelStation — Fuel station software for Afghanistan',
    phone_label: 'Phone',
    phone: AF_CONTACT.phone,
    phone_tel: AF_CONTACT.phone_tel,
    email_label: 'Email',
    email: AF_CONTACT.email,
    login_label: 'Login',
    login_url: 'https://app.petroleu.com/login',
    cta_label: 'See it in Action',
    cta_url: 'https://app.petroleu.com/demo',
    cta_enabled: true,
    trial_label: 'Start Free Trial',
    trial_url: '/contact',
    resources_label: 'Resources',
  },
  'af|fa-AF': {
    brand_name: 'پترولیو',
    top_bar_enabled: true,
    top_bar_left_text: 'FuelStation — نرم‌افزار پمپ تیل برای افغانستان',
    phone_label: 'تلفن',
    phone: AF_CONTACT.phone,
    phone_tel: AF_CONTACT.phone_tel,
    email_label: 'ایمیل',
    email: AF_CONTACT.email,
    login_label: 'ورود',
    login_url: 'https://app.petroleu.com/login',
    cta_label: 'در عمل ببینید',
    cta_url: 'https://app.petroleu.com/demo',
    cta_enabled: true,
    trial_label: 'آغاز آزمایش رایگان',
    trial_url: '/contact',
    resources_label: 'منابع',
  },
  'af|ps-AF': {
    brand_name: 'پترولیو',
    top_bar_enabled: true,
    top_bar_left_text: 'FuelStation — د افغانستان لپاره د تیل پمپ سافټویر',
    phone_label: 'تلیفون',
    phone: AF_CONTACT.phone,
    phone_tel: AF_CONTACT.phone_tel,
    email_label: 'برېښنالیک',
    email: AF_CONTACT.email,
    login_label: 'ننوتل',
    login_url: 'https://app.petroleu.com/login',
    cta_label: 'په عمل کې وګورئ',
    cta_url: 'https://app.petroleu.com/demo',
    cta_enabled: true,
    trial_label: 'وړیا ازموینه پیل کړئ',
    trial_url: '/contact',
    resources_label: 'سرچینې',
  },
}

/** @type {Record<string, object>} */
const FOOTER_BY_LOCALE = {
  'pk|en-PK': {
    brand_name: 'Petroleu',
    footer_credit: 'Made with care in Pakistan',
    copyright_text: '© {year} {site}. All rights reserved.',
    phone: PK_CONTACT.phone,
    phone_tel: PK_CONTACT.phone_tel,
    email: PK_CONTACT.email,
    address: PK_CONTACT.address,
    facebook_url: 'https://facebook.com/petroleu.com',
    instagram_url: 'https://instagram.com/petroleu.com',
    linkedin_url: 'https://linkedin.com/company/petroleu',
    youtube_url: 'https://youtube.com/@petroleu',
    heading_product: 'Product',
    heading_resources: 'Resources',
    heading_company: 'Company',
    heading_legal: 'Legal',
    language_label: 'Language & Region',
    about_label: 'About Us',
    contact_label: 'Contact',
    login_label: 'Login',
    get_started_label: 'Get Started',
    privacy_label: 'Privacy Policy',
    terms_label: 'Terms of Service',
    refund_label: 'Refund Policy',
    admin_login_label: 'Admin Login',
  },
  'af|en-AF': {
    brand_name: 'Petroleu',
    footer_credit: 'Built for fuel stations in Afghanistan',
    copyright_text: '© {year} {site}. All rights reserved.',
    phone: AF_CONTACT.phone,
    phone_tel: AF_CONTACT.phone_tel,
    email: AF_CONTACT.email,
    address: AF_CONTACT.address,
    facebook_url: '',
    instagram_url: '',
    linkedin_url: '',
    youtube_url: '',
    heading_product: 'Product',
    heading_resources: 'Resources',
    heading_company: 'Company',
    heading_legal: 'Legal',
    language_label: 'Language & Region',
    about_label: 'About',
    contact_label: 'Contact',
    login_label: 'Login',
    get_started_label: 'Get Started',
    privacy_label: 'Privacy Policy',
    terms_label: '',
    refund_label: '',
    admin_login_label: 'Admin Login',
  },
  'af|fa-AF': {
    brand_name: 'پترولیو',
    footer_credit: 'ساخته‌شده برای پمپ‌های تیل افغانستان',
    copyright_text: '© {year} {site}. تمامی حقوق محفوظ است.',
    phone: AF_CONTACT.phone,
    phone_tel: AF_CONTACT.phone_tel,
    email: AF_CONTACT.email,
    address: AF_CONTACT.address,
    facebook_url: '',
    instagram_url: '',
    linkedin_url: '',
    youtube_url: '',
    heading_product: 'محصول',
    heading_resources: 'منابع',
    heading_company: 'شرکت',
    heading_legal: 'حقوقی',
    language_label: 'زبان و منطقه',
    about_label: 'درباره ما',
    contact_label: 'تماس',
    login_label: 'ورود',
    get_started_label: 'شروع کنید',
    privacy_label: 'سیاست حریم خصوصی',
    terms_label: '',
    refund_label: '',
    admin_login_label: 'ورود مدیر',
  },
  'af|ps-AF': {
    brand_name: 'پترولیو',
    footer_credit: 'د افغانستان د تیل پمپونو لپاره جوړ شوی',
    copyright_text: '© {year} {site}. ټول حقوق خوندي دي.',
    phone: AF_CONTACT.phone,
    phone_tel: AF_CONTACT.phone_tel,
    email: AF_CONTACT.email,
    address: AF_CONTACT.address,
    facebook_url: '',
    instagram_url: '',
    linkedin_url: '',
    youtube_url: '',
    heading_product: 'محصول',
    heading_resources: 'سرچینې',
    heading_company: 'شرکت',
    heading_legal: 'حقوقي',
    language_label: 'ژبه او سیمه',
    about_label: 'زموږ په اړه',
    contact_label: 'اړیکه',
    login_label: 'ننوتل',
    get_started_label: 'پیل وکړئ',
    privacy_label: 'د محرمیت تګلاره',
    terms_label: '',
    refund_label: '',
    admin_login_label: 'د مدیر ننوتل',
  },
}

const FOOTER_DESCRIPTION = {
  'pk|en-PK':
    'Petrol pump management software for fuel inventory, sales, credit, and daily closing.',
  'af|en-AF':
    'Petroleu helps fuel station owners run nozzle sales, tank stock, credit, and reporting from one system.',
  'af|fa-AF':
    'Petroleu به مالکان پمپ تیل کمک می‌کند فروش نوزل، موجودی تانک، اعتبار و گزارش‌دهی را از یک سیستم اداره کنند.',
  'af|ps-AF':
    'Petroleu د تیل پمپ مالکانو سره مرسته کوي چې نوزل پلور، ټانک موجودي، اعتبار او راپورونه له یوه سیستم اداره کړي.',
}

export function localeKey(market, locale) {
  return `${market}|${locale}`
}

/**
 * Exact market+locale only. Unknown combinations return empty chrome (never PK fallback for AF).
 */
export function defaultHeaderData(market, locale) {
  const key = localeKey(market, locale)
  if (HEADER_BY_LOCALE[key]) return { ...HEADER_BY_LOCALE[key] }
  if (market === 'af') return { ...(HEADER_BY_LOCALE['af|en-AF'] || {}) }
  return { ...(HEADER_BY_LOCALE['pk|en-PK'] || {}) }
}

export function defaultFooterData(market, locale) {
  const key = localeKey(market, locale)
  if (FOOTER_BY_LOCALE[key]) return { ...FOOTER_BY_LOCALE[key] }
  if (market === 'af') return { ...(FOOTER_BY_LOCALE['af|en-AF'] || {}) }
  return { ...(FOOTER_BY_LOCALE['pk|en-PK'] || {}) }
}

export function defaultFooterDescription(market, locale) {
  const key = localeKey(market, locale)
  if (FOOTER_DESCRIPTION[key]) return FOOTER_DESCRIPTION[key]
  if (market === 'af') return FOOTER_DESCRIPTION['af|en-AF'] || ''
  return FOOTER_DESCRIPTION['pk|en-PK'] || ''
}

export function defaultHeaderTitle(market, locale) {
  return defaultHeaderData(market, locale).brand_name || 'FuelStation'
}

export function defaultFooterTitle(market, locale) {
  return defaultFooterData(market, locale).brand_name || 'FuelStation'
}

/**
 * Merge seed defaults into existing data without wiping non-empty custom values.
 * Empty string / null / undefined get filled from defaults.
 * Skips filling empty defaults (so AF empty contacts do not overwrite and PK empties do not wipe).
 */
export function mergeLayoutData(existing, defaults) {
  const out = { ...(existing && typeof existing === 'object' ? existing : {}) }
  for (const [k, v] of Object.entries(defaults || {})) {
    const cur = out[k]
    if (cur == null || cur === '') {
      if (v == null || v === '') continue
      out[k] = v
    }
  }
  return out
}

export const SUPPORTED_LAYOUT_LOCALES = [
  { market_code: 'pk', locale_code: 'en-PK' },
  { market_code: 'af', locale_code: 'en-AF' },
  { market_code: 'af', locale_code: 'fa-AF' },
  { market_code: 'af', locale_code: 'ps-AF' },
]
