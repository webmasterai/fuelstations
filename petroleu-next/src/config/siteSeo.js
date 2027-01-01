/**
 * Canonical marketing origin — official site is petroleu.com (not petroleu.pk).
 * Used for sitemap, JSON-LD, og:url, and client-side meta updates.
 */
export const SITE_ORIGIN = 'https://petroleu.com'

export const OG_IMAGE_PATH = '/og-image.png'

export function absoluteUrl(path = '') {
  if (!path || path === '/') return SITE_ORIGIN
  if (/^https?:\/\//i.test(path)) {
    try {
      const u = new URL(path)
      // Normalize known Petroleu hosts to canonical origin; keep external CDN as-is
      if (u.hostname === 'petroleu.com' || u.hostname === 'www.petroleu.com') {
        const p = u.pathname.replace(/\/+$/, '') || '/'
        return p === '/' ? SITE_ORIGIN : `${SITE_ORIGIN}${p}`
      }
      return path
    } catch {
      return path
    }
  }
  const p = path.startsWith('/') ? path : `/${path}`
  return `${SITE_ORIGIN}${p}`
}

const kw =
  'FuelStation, petrol pump software Pakistan, fuel station management, PMS, nozzle sales, tank stock, petrol pump accounting, Lahore, CNG POS, petrol station POS'

export const marketingPagesSeo = {
  '/': {
    title: 'FuelStation — Petrol Pump Software Pakistan | Fuel Station Management',
    description:
      'FuelStation: cloud petrol pump management for Pakistan — real-time stock, nozzle sales, dipping, customer credit, payroll & financial reports. Demo & pricing.',
    keywords: `${kw}, petrol pump management software`,
  },
  '/features': {
    title: 'Features — FuelStation Petrol Pump Software | Stock, Sales & Accounting',
    description:
      'Explore FuelStation features: nozzle readings, tank dipping, credit sales, shifts, POS, reports and double-entry accounting built for Pakistani fuel stations.',
    keywords: `${kw}, petrol pump features, fuel inventory software`,
  },
  '/pricing': {
    title: 'FuelStation Pricing | Petrol Pump Software Plans in Pakistan',
    description:
      'FuelStation petrol pump software plans for Pakistan: Lite PKR 1,999/mo, Professional PKR 3,999/mo, Automation Station PKR 9,999/mo. Guided 30-day pilot, money-back guarantee. Book a demo.',
    keywords: `${kw}, petrol pump software price Pakistan`,
  },
  '/about': {
    title: 'About — FuelStation | Digital Softs Fuel Station Software',
    description:
      'Learn about FuelStation and Digital Softs — petrol pump and fuel station management software trusted by operators across Pakistan.',
    keywords: `${kw}, Digital Softs, about FuelStation`,
  },
  '/contact': {
    title: 'Contact — FuelStation | Demo, Sales & Support Pakistan',
    description:
      'Contact FuelStation for a demo, onboarding, or support. Lahore office, WhatsApp, and email — petrol pump software for Pakistan.',
    keywords: `${kw}, petrol pump software demo, fuel station support`,
  },
  '/analytics': {
    title: 'Analytics — FuelStation | Sales & Margin Dashboards for Pumps',
    description:
      'Fuel station analytics with FuelStation: margins, product mix, alerts and variance signals for petrol pump owners in Pakistan.',
    keywords: `${kw}, fuel station analytics, pump sales dashboard`,
  },
  '/industries': {
    title: 'Industries — FuelStation | Petrol Pumps, CNG & Fuel Retail',
    description:
      'FuelStation for petrol pumps, highway outlets, and fuel retail — industry-specific workflows and reporting for Pakistan.',
    keywords: `${kw}, CNG station software, highway fuel outlet`,
  },
  '/product/reports': {
    title: 'Reports — FuelStation | Daily, P&L, Stock & Ledger for Pumps',
    description:
      'Financial and operational reports for petrol pumps: daily sales, stock, P&L, trial balance and more with FuelStation.',
    keywords: `${kw}, petrol pump daily report, fuel station P&L`,
  },
  '/get-started': {
    title: 'Get Started — FuelStation | Onboard Your Petrol Pump',
    description:
      'Start with FuelStation: quick setup for your fuel station — tanks, nozzles, shifts and go-live support in Pakistan.',
    keywords: `${kw}, petrol pump onboarding`,
  },
  '/privacy-policy': {
    title: 'Privacy Policy — FuelStation | Digital Softs',
    description:
      'FuelStation Privacy Policy: how Digital Softs collects, uses, and protects account, business, and technical data in our petrol pump management software and apps.',
    keywords: `${kw}, privacy policy, data protection, Google Play`,
  },
  '/faq': {
    title: 'FAQ — FuelStation | Petrol Pump Software Questions',
    description:
      'Frequently asked questions about FuelStation petrol pump management software — pricing, nozzle readings, tank dipping, credit, mobile access, and reports.',
    keywords: `${kw}, petrol pump software FAQ, fuel station software questions`,
  },
  '/developers': {
    title: 'FuelStation Developer Resources | API Notes & Documentation',
    description:
      'FuelStation developer resources — public CMS endpoints, OpenAPI, Markdown content negotiation, operator documentation links, and integration guidance for fuel station software.',
    keywords: `${kw}, FuelStation API, developer documentation, petrol pump software integration`,
  },
  '/docs': {
    title: 'FuelStation Docs | Product & Developer Documentation',
    description:
      'FuelStation documentation index — product overview, public website API notes, OpenAPI, and operator guides for petrol pump and fuel station management software.',
    keywords: `${kw}, FuelStation docs, petrol pump software documentation`,
  },
  '/docs/api': {
    title: 'FuelStation API Docs | Public OpenAPI & CMS Endpoints',
    description:
      'FuelStation API documentation for the official website: public CMS reads, contact forms, health, and the OpenAPI 3.1 specification. Tenant ERP APIs remain private.',
    keywords: `${kw}, FuelStation API documentation, OpenAPI, public CMS`,
  },
  '/blog': {
    title: 'Resources & Blog — FuelStation Petrol Pump Software',
    description:
      'Guides, walkthroughs, and fuel station management articles from FuelStation — stock control, automation, credit billing, and daily closing.',
    keywords: `${kw}, petrol pump blog, fuel station guides`,
  },
  '/privacy': {
    title: 'Privacy Policy — FuelStation | Digital Softs',
    description:
      'FuelStation Privacy Policy: how Digital Softs collects, uses, and protects account, business, and technical data.',
    keywords: `${kw}, privacy policy`,
  },
}
