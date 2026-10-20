import { writeFileSync, mkdirSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'app')

const marketing = {
  features: 'FeaturesMarketingPage',
  pricing: 'PricingMarketingPage',
  about: 'AboutMarketingPage',
  contact: 'ContactMarketingPage',
  blog: 'BlogMarketingPage',
  faq: 'FaqMarketingPage',
  developers: 'DevelopersMarketingPage',
  analytics: 'AnalyticsMarketingPage',
  industries: 'IndustriesMarketingPage',
  'privacy-policy': 'PrivacyPolicyPage',
  // /privacy → redirect in next.config; /get-started → server redirect pages (do not regenerate)
  docs: 'DocsMarketingPage',
  'docs/api': 'DocsApiMarketingPage',
  'product/reports': 'ReportsMarketingPage',
}

/**
 * Server page: generateMetadata + MarketingRoute prefetch so crawlers get real HTML.
 * Client page component lives in legacy-pages (must have 'use client').
 */
function pageServer(importName, pathname) {
  const pathLiteral = JSON.stringify(pathname)
  return `import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/${importName}'

export async function generateMetadata() {
  return resolveMarketingMetadata(${pathLiteral})
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={${pathLiteral}}>
      <Page />
    </MarketingRoute>
  )
}
`
}

function pathForPrefix(prefix, route) {
  if (!prefix) return `/${route}`
  return `/${prefix}/${route}`.replace(/\/+/g, '/')
}

for (const [route, name] of Object.entries(marketing)) {
  const dir = path.join(root, route)
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, 'page.tsx'), pageServer(name, `/${route}`))
  for (const prefix of ['af', 'af/ps', 'af/en']) {
    const d = path.join(root, prefix, route)
    mkdirSync(d, { recursive: true })
    writeFileSync(path.join(d, 'page.tsx'), pageServer(name, pathForPrefix(prefix, route)))
  }
}

// Home (PK + AF indexes)
writeFileSync(path.join(root, 'page.tsx'), pageServer('HomePage', '/'))
for (const prefix of ['af', 'af/ps', 'af/en']) {
  const d = path.join(root, prefix)
  mkdirSync(d, { recursive: true })
  writeFileSync(path.join(d, 'page.tsx'), pageServer('HomePage', `/${prefix}`))
}

// Blog detail — server asserts existence → real HTTP 404
function blogServer(pathnameTemplate) {
  return `import { notFound } from 'next/navigation'
import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import { assertBlogSlugExists } from '@/lib/seo/assertMarketingRoute'
import Page from '@/legacy-pages/marketing/BlogDetailPage'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const pathname = ${pathnameTemplate}
  return resolveMarketingMetadata(pathname)
}

export default async function RoutePage({ params }: Props) {
  const { slug } = await params
  const pathname = ${pathnameTemplate}
  if (!(await assertBlogSlugExists(pathname))) notFound()
  return (
    <MarketingRoute pathname={pathname}>
      <Page />
    </MarketingRoute>
  )
}
`
}

const blogConfigs = [
  ['blog/[slug]', '`/blog/${slug}`'],
  ['af/blog/[slug]', '`/af/blog/${slug}`'],
  ['af/ps/blog/[slug]', '`/af/ps/blog/${slug}`'],
  ['af/en/blog/[slug]', '`/af/en/blog/${slug}`'],
]
for (const [p, tmpl] of blogConfigs) {
  mkdirSync(path.join(root, p), { recursive: true })
  writeFileSync(path.join(root, p, 'page.tsx'), blogServer(tmpl))
}

// CMS / city catch-all
function slugServer(pathnameTemplate) {
  return `import { notFound } from 'next/navigation'
import type { ComponentType } from 'react'
import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import { assertCmsOrCitySlugExists } from '@/lib/seo/assertMarketingRoute'
import CmsMarketingPage from '@/legacy-pages/marketing/CmsMarketingPage'
import CityLandingPage from '@/legacy-pages/marketing/CityLandingPage'
import { isCityLandingSlug } from '@/content/cityLandingContent'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const pathname = ${pathnameTemplate}
  return resolveMarketingMetadata(pathname)
}

export default async function RoutePage({ params }: Props) {
  const { slug } = await params
  const pathname = ${pathnameTemplate}
  if (!(await assertCmsOrCitySlugExists(pathname))) notFound()

  const Child = (
    isCityLandingSlug(slug)
      ? CityLandingPage
      : CmsMarketingPage
  ) as unknown as ComponentType<{ slug?: string }>

  return (
    <MarketingRoute pathname={pathname}>
      <Child slug={slug} />
    </MarketingRoute>
  )
}
`
}

const slugConfigs = [
  ['[slug]', '`/${slug}`'],
  ['af/[slug]', '`/af/${slug}`'],
  ['af/ps/[slug]', '`/af/ps/${slug}`'],
  ['af/en/[slug]', '`/af/en/${slug}`'],
]
for (const [p, tmpl] of slugConfigs) {
  mkdirSync(path.join(root, p), { recursive: true })
  writeFileSync(path.join(root, p, 'page.tsx'), slugServer(tmpl))
}

// Admin stays client-only (noindex via AdminLayout)
const adminMap = {
  '': 'AdminDashboardPage',
  pricing: 'AdminPricingPlansPage',
  sections: 'AdminSectionsPage',
  pages: 'AdminPagesPage',
  navigation: 'AdminNavigationPage',
  markets: 'AdminMarketsPage',
  locales: 'AdminLocalesPage',
  media: 'AdminMediaPage',
  blog: 'AdminBlogPage',
  seo: 'AdminSeoPage',
  settings: 'AdminSettingsPage',
  inquiries: 'AdminInquiriesPage',
  users: 'AdminUsersPage',
  profile: 'AdminProfilePage',
}

for (const [route, name] of Object.entries(adminMap)) {
  const dir = path.join(root, 'admin', route)
  mkdirSync(dir, { recursive: true })
  const content = `'use client'\n\nimport Page from '@/legacy-pages/admin/${name}'\nimport AdminLayout from '@/legacy-pages/admin/AdminLayout'\n\nexport default function RoutePage() {\n  return (\n    <AdminLayout>\n      <Page />\n    </AdminLayout>\n  )\n}\n`
  writeFileSync(path.join(dir, 'page.tsx'), content)
}

mkdirSync(path.join(root, 'admin', 'login'), { recursive: true })
writeFileSync(
  path.join(root, 'admin', 'login', 'page.tsx'),
  `'use client'\n\nimport Page from '@/legacy-pages/admin/AdminLoginPage'\n\nexport default function RoutePage() {\n  return <Page />\n}\n`,
)

mkdirSync(path.join(root, 'admin', 'password'), { recursive: true })
writeFileSync(
  path.join(root, 'admin', 'password', 'page.tsx'),
  `'use client'\n\nimport Page from '@/legacy-pages/admin/AdminProfilePage'\nimport AdminLayout from '@/legacy-pages/admin/AdminLayout'\n\nexport default function RoutePage() {\n  return (\n    <AdminLayout>\n      <Page />\n    </AdminLayout>\n  )\n}\n`,
)

console.log('App routes written (SSR marketing + client admin)')
