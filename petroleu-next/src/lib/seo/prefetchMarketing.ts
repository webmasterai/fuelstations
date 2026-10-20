/**
 * Server-side React Query prefetch for marketing routes.
 *
 * Query keys MUST match `useCmsQuery`:
 *   ['cms', market, locale, ...keyParts, paramsKey]   paramsKey = config.params ? JSON.stringify(config.params) : ''
 * and data MUST match what `cmsGet` returns (the unwrapped `data` of GET /api/cms/*).
 * Each `q(...)` call below mirrors one client hook call (see comment with its source).
 */
import { QueryClient, dehydrate } from '@tanstack/react-query'
import { ensureSeedData } from '@/lib/storage/ensureSeed'
import {
  blogExists,
  getBlogList,
  getBlogPost,
  getFaqs,
  getFirstSection,
  getHero,
  getLayoutSection,
  getNavigation,
  getPricingPlans,
  getPublishedPage,
  getSettings,
  getTestimonials,
  listAllPageSections,
  listPublishedSections,
} from '@/lib/cms/publicRead'
import { normalizePath, resolveMarketLocaleFromPath, stripMarketPrefix } from '@/lib/seo/marketFromPath'

/** First-level routes that have their own page file (everything else single-segment is a CMS/city page). */
const STATIC_SLUGS = new Set([
  'about',
  'analytics',
  'blog',
  'contact',
  'developers',
  'docs',
  'faq',
  'features',
  'get-started',
  'industries',
  'pricing',
  'privacy',
  'privacy-policy',
  'product',
])

type Params = Record<string, unknown>

/** JSON round-trip: drops `undefined`, guarantees serializable dehydrated state, never returns undefined. */
const plain = (v: unknown) => JSON.parse(JSON.stringify(v ?? null))

export async function dehydrateMarketingState(pathname: string) {
  await ensureSeedData()
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
  })
  const self = normalizePath(pathname)
  const { market, locale } = resolveMarketLocaleFromPath(self)
  const logical = stripMarketPrefix(self) as string
  const segments = logical.split('/').filter(Boolean)
  const m = market
  const l = locale

  const jobs: Promise<void>[] = []
  const q = (keyParts: string[], load: () => Promise<unknown>, params?: Params) => {
    jobs.push(
      queryClient.prefetchQuery({
        queryKey: ['cms', m, l, ...keyParts, params ? JSON.stringify(params) : ''],
        queryFn: async () => plain(await load()),
      }),
    )
  }
  const heading = (key: string, page = 'home') =>
    // useSectionHeading: ['section-heading', key, page], params { page }
    q(['section-heading', key, page], () => getFirstSection(m, l, page, `heading:${key}`), { page })
  const hero = (page: string) => q(['hero', page], () => getHero(m, l, page)) // usePageHero / HeroSection
  const cta = (slug: string) => q(['cta', slug], () => getFirstSection(m, l, slug, 'cta')) // CtaSection / page CTAs
  const demo = (key: string) => q(['demo-block', key], () => getFirstSection(m, l, 'home', `demo:${key}`)) // useDemoBlock
  const pageSections = (slug: string) => q(['page-sections', slug], () => listAllPageSections(m, l, slug)) // CmsFlexibleSections
  const features = (page: string, type: string) =>
    q(['features', page, type], () => listPublishedSections(m, l, page, `feature:${type}`), { page, type })

  // ── Site chrome on every page ────────────────────────────────────────────────
  // SiteHeader.jsx / ContactTopBar.jsx / SiteFooter.jsx / useUiCopy.js
  q(['layout', 'header'], () => getLayoutSection(m, l, 'header'))
  q(['layout', 'footer'], () => getLayoutSection(m, l, 'footer'))
  for (const [keyParts, location] of [
    [['nav', 'header'], 'header'],
    [['nav', 'mega'], 'mega'],
    [['nav', 'announcement'], 'announcement'],
    [['nav', 'header', 'footer-reuse'], 'header'],
    [['nav', 'mega', 'footer-reuse'], 'mega'],
  ] as [string[], string][]) {
    q(keyParts, () => getNavigation(m, l, location), { location })
  }
  // Same /settings payload is requested under several keys; read it once.
  const settingsOnce = getSettings(m, l)
  for (const key of [['settings', 'footer'], ['settings', 'topbar'], ['settings', 'ui-copy'], ['settings']]) {
    q(key, () => settingsOnce)
  }

  // ── Home ─────────────────────────────────────────────────────────────────────
  if (logical === '/') {
    hero('home') // HeroSection
    if (market === 'af') {
      // AfghanistanComingSoonPage
      q(['hero', 'home', 'af'], () => getHero(m, l, 'home'))
      q(['settings', 'af'], () => settingsOnce)
    }
    q(['stats'], () => listPublishedSections(m, l, 'home', 'stat')) // StatsSection
    heading('logos')
    q(['trusted-logos'], () => listPublishedSections(m, l, 'home', 'logo'))
    features('home', 'card') // FeaturesSection
    heading('features')
    q(['how-it-works'], () => listPublishedSections(m, l, 'home', 'how-it-works')) // GettingStartedSection
    heading('getting-started')
    heading('invoice') // InvoiceSection
    demo('invoice')
    heading('reports') // ReportsSection
    demo('reports')
    q(['industries', 'home'], async () => {
      // IndustriesSection variant="home" → /industries (home → industries cards → industries)
      const home = await listPublishedSections(m, l, 'home', 'industry')
      if (home.length) return home
      const cards = await listPublishedSections(m, l, 'industries', 'industry-card')
      if (cards.length) return cards
      return listPublishedSections(m, l, 'industries', 'industry')
    })
    heading('industries')
    q(['mobile-features'], () => listPublishedSections(m, l, 'home', 'mobile-feature')) // MobileSection
    heading('mobile')
    q(['analytics-cards'], async () => {
      // AnalyticsSection
      const home = await listPublishedSections(m, l, 'home', 'analytics-card')
      return home.length ? home : listPublishedSections(m, l, 'analytics', 'analytics-card')
    })
    heading('analytics')
    q(['why-choose-reasons'], () => listPublishedSections(m, l, 'home', 'why-choose')) // WhyChooseSection
    q(['supported-brands'], () => listPublishedSections(m, l, 'home', 'supported-brand'))
    heading('why-choose')
    q(['testimonials'], () => getTestimonials(m, l)) // TestimonialsSection
    heading('testimonials')
    q(['blog', 'homepage'], () => getBlogList(m, l, { homepage: true }), { homepage: 1 }) // BlogPreviewSection
    heading('blog')
    cta('home-mid')
    cta('home-bottom')
    q(['pricing-plans'], () => getPricingPlans(m, l)) // PricingSection
    heading('pricing')
    q(['market-pricing'], async () => {
      const { getPublicMarketPricingMeta } = await import('@/lib/cms/marketPricing')
      return getPublicMarketPricingMeta(m)
    })
    q(['faqs'], () => getFaqs(m, l, 'home')) // FaqSection
    q(['faqs', 'jsonld'], () => getFaqs(m, l, 'home')) // HomePage JSON-LD
    heading('faq')
    pageSections('home')
  }

  // ── Pricing ──────────────────────────────────────────────────────────────────
  if (logical === '/pricing') {
    hero('pricing')
    q(['pricing-plans'], () => getPricingPlans(m, l))
    heading('pricing') // PricingSection still calls the hook with hideHeading
    q(['faq', 'pricing'], () => getFaqs(m, l, 'pricing'), { page: 'pricing' })
    q(['market-pricing'], async () => {
      const { getPublicMarketPricingMeta } = await import('@/lib/cms/marketPricing')
      return getPublicMarketPricingMeta(m)
    })
  }

  // ── FAQ ──────────────────────────────────────────────────────────────────────
  if (logical === '/faq') {
    hero('faq')
    q(['faq-page'], () => getFaqs(m, l, 'faq'), { page: 'faq' })
    if (market === 'af') q(['faq-home-fallback'], () => getFaqs(m, l, 'home'), { page: 'home' })
  }

  // ── Features ─────────────────────────────────────────────────────────────────
  if (logical === '/features') {
    features('features', 'detailed')
    features('features', 'benefit_bar')
    features('home', 'card') // FeaturesSection cardsPageSlug="home"
    heading('features', 'features')
    cta('features')
  }

  // ── About ────────────────────────────────────────────────────────────────────
  if (logical === '/about') {
    hero('about')
    q(['mission'], () => listPublishedSections(m, l, 'about', 'mission-value'))
    q(['company-story'], () => getFirstSection(m, l, 'about', 'company-story'))
    q(['team'], () => listPublishedSections(m, l, 'about', 'team'))
    cta('about')
    pageSections('about')
  }

  if (logical === '/analytics') {
    hero('analytics')
    cta('analytics')
  }

  if (logical === '/contact') {
    hero('contact')
    // ContactMarketingPage uses '/faqs' with params.page=contact under key ['faq','contact']
    q(['faq', 'contact'], () => getFaqs(m, l, 'contact'), { page: 'contact' })
  }

  if (logical === '/developers') {
    hero('developers')
    q(['page-cards', 'developers'], () => listPublishedSections(m, l, 'developers', 'page-card'))
  }

  if (logical === '/privacy-policy' || logical === '/privacy') {
    q(['legal-page', 'privacy-policy'], () => getFirstSection(m, l, 'legal', 'privacy-policy'))
  }

  // ── Blog ─────────────────────────────────────────────────────────────────────
  if (logical === '/blog') {
    q(['blog'], () => getBlogList(m, l)) // BlogMarketingPage
  }
  if (segments[0] === 'blog' && segments.length === 2) {
    const slug = segments[1]
    // BlogDetailPage: API returns 404 for missing posts → leave the query un-hydrated (client shows not-found/fallback).
    if (await blogExists(m, l, slug)) {
      q(['blog', slug], async () => (await getBlogPost(m, l, slug)) ?? Promise.reject(new Error('Not found')))
    }
  }

  // ── CMS pages and city landings: /:slug ──────────────────────────────────────
  if (segments.length === 1 && !STATIC_SLUGS.has(segments[0])) {
    const slug = segments[0]
    // CmsMarketingPage and CityLandingPage both use ['page', slug] → /page/:slug
    q(['page', slug], () => getPublishedPage(m, l, slug))
  }

  await Promise.all(jobs)
  return dehydrate(queryClient)
}
