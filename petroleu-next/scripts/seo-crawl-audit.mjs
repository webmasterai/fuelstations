/**
 * Phase 1 raw-HTML crawl of sitemap + representative invalid routes.
 * Usage: node scripts/seo-crawl-audit.mjs [baseUrl]
 */
import { writeFileSync } from 'fs'

const BASE = (process.argv[2] || 'http://127.0.0.1:3010').replace(/\/+$/, '')
const AGENTS = {
  curl: 'curl/8.0',
  chrome:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Googlebot: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  GPTBot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.0; +https://openai.com/gptbot',
  PerplexityBot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
}

function textWords(html) {
  // Strip scripts/styles then count words in body-ish text
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return stripped ? stripped.split(/\s+/).filter(Boolean).length : 0
}

function parseHtml(html, finalUrl) {
  // Lightweight parse without cheerio dependency if missing
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]?.replace(/\s+/g, ' ').trim() || ''
  const desc =
    (html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i) ||
      [])[1] || ''
  const canons = [...html.matchAll(/<link[^>]+rel=["']canonical["'][^>]*>/gi)].map((m) => {
    const href = (m[0].match(/href=["']([^"']+)["']/i) || [])[1] || ''
    return href
  })
  const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) =>
    m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
  )
  const jsonLd = (html.match(/application\/ld\+json/gi) || []).length
  const localhost = /localhost|127\.0\.0\.1/i.test(html.replace(BASE, ''))
  const storeTest = /store\s*test|تست\s*ذخیره|د\s*ذخیره\s*ازموینه/i.test(html)
  const words = textWords(html)
  const internalLinks = (html.match(/href=["']\/[^"']*["']/g) || []).length
  return {
    title,
    description: desc,
    canonicals: canons,
    canonical: canons[0] || '',
    h1s,
    h1: h1s[0] || '',
    jsonLd,
    words,
    internalLinks,
    localhost,
    storeTest,
    finalUrl,
  }
}

async function fetchOne(path, ua = AGENTS.curl, redirect = 'manual') {
  const url = path.startsWith('http') ? path : `${BASE}${path}`
  const res = await fetch(url, {
    headers: { 'User-Agent': ua, Accept: 'text/html,*/*' },
    redirect,
  })
  const html = await res.text()
  return { status: res.status, headers: Object.fromEntries(res.headers.entries()), html, url }
}

async function main() {
  const sm = await fetch(`${BASE}/sitemap.xml`)
  const smXml = await sm.text()
  const urls = [...smXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
  const lastmods = [...smXml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1])
  const uniqueLastmod = new Set(lastmods)

  const paths = urls.map((u) => {
    try {
      const p = new URL(u).pathname
      return p || '/'
    } catch {
      return u
    }
  })

  console.log(`Sitemap URLs: ${paths.length}; lastmod values: ${uniqueLastmod.size}`)

  const rows = []
  for (const path of paths) {
    const { status, html } = await fetchOne(path, AGENTS.curl, 'follow')
    const parsed = parseHtml(html, path)
    const expectedCanon =
      path === '/' ? 'https://petroleu.com/' : `https://petroleu.com${path.replace(/\/+$/, '') || ''}`
    rows.push({
      path,
      status,
      ...parsed,
      selfCanonical: parsed.canonical === expectedCanon || parsed.canonical === expectedCanon.replace(/\/$/, ''),
      thin: parsed.words < 50,
    })
    process.stdout.write('.')
  }
  console.log('')

  // Representative multi-UA checks
  const samples = ['/', '/pricing', '/features', '/faq', '/about', '/af', '/af/en/pricing', '/af/ps']
  const uaMatrix = {}
  for (const path of samples) {
    uaMatrix[path] = {}
    for (const [name, ua] of Object.entries(AGENTS)) {
      const { status, html } = await fetchOne(path, ua, 'follow')
      const p = parseHtml(html, path)
      uaMatrix[path][name] = { status, words: p.words, title: p.title, canonical: p.canonical, h1: p.h1 }
    }
  }

  // Invalid routes
  const invalids = {}
  for (const path of ['/this-does-not-exist', '/ur', '/blog/not-a-real-slug-xyz', '/petrol-pump-software-notacity']) {
    const { status, headers, html } = await fetchOne(path, AGENTS.curl, 'manual')
    invalids[path] = {
      status,
      location: headers.location || '',
      words: textWords(html),
      title: (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]?.trim() || '',
    }
  }

  // Privacy redirect
  const privacy = await fetchOne('/privacy', AGENTS.curl, 'manual')
  const privacyFollow = await fetchOne('/privacy', AGENTS.curl, 'follow')

  // llms + robots
  const llms = await fetchOne('/llms.txt', AGENTS.curl, 'follow')
  const robots = await fetchOne('/robots.txt', AGENTS.curl, 'follow')

  // Aggregate
  const titles = {}
  const descs = {}
  let noH1 = 0
  let multiH1 = 0
  let thin = 0
  let badCanon = 0
  let multiCanon = 0
  let storeTest = 0
  let localhost = 0
  let non200 = 0
  for (const r of rows) {
    titles[r.title] = (titles[r.title] || 0) + 1
    descs[r.description] = (descs[r.description] || 0) + 1
    if (!r.h1) noH1++
    if (r.h1s.length > 1) multiH1++
    if (r.thin) thin++
    if (!r.selfCanonical) badCanon++
    if (r.canonicals.length !== 1) multiCanon++
    if (r.storeTest) storeTest++
    if (r.localhost) localhost++
    if (r.status !== 200) non200++
  }
  const dupTitles = Object.entries(titles).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1])
  const dupDescs = Object.entries(descs).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1])

  const report = {
    base: BASE,
    sitemapCount: paths.length,
    lastmodDistinct: uniqueLastmod.size,
    lastmodSample: [...uniqueLastmod].slice(0, 5),
    totals: {
      non200,
      selfCanonicalOk: rows.length - badCanon,
      badCanonical: badCanon,
      multiCanonical: multiCanon,
      noH1,
      multiH1,
      thinUnder50Words: thin,
      storeTestPages: storeTest,
      localhostLeak: localhost,
      duplicateTitleGroups: dupTitles.length,
      duplicateDescriptionGroups: dupDescs.length,
    },
    topDuplicateTitles: dupTitles.slice(0, 10),
    topDuplicateDescriptions: dupDescs.slice(0, 10),
    noH1Paths: rows.filter((r) => !r.h1).map((r) => r.path),
    thinPaths: rows.filter((r) => r.thin).map((r) => ({ path: r.path, words: r.words })),
    badCanonPaths: rows.filter((r) => !r.selfCanonical).map((r) => ({ path: r.path, canonical: r.canonical })),
    privacyRedirect: { status: privacy.status, location: privacy.headers.location || '' },
    privacyFollow: {
      status: privacyFollow.status,
      canonical: parseHtml(privacyFollow.html, '/privacy').canonical,
      title: parseHtml(privacyFollow.html, '/privacy').title,
    },
    invalids,
    uaMatrix,
    llms: {
      status: llms.status,
      hasLocalhost: /localhost|127\.0\.0\.1/i.test(llms.html),
      hasPrice: /1,?999|3,?999|6,?999|9,?999/i.test(llms.html),
      snippet: llms.html.slice(0, 400),
    },
    robots: {
      status: robots.status,
      hasGpt: /GPTBot/i.test(robots.html),
      hasPerplexity: /PerplexityBot/i.test(robots.html),
      hasOai: /OAI-SearchBot/i.test(robots.html),
    },
    sampleRows: rows.filter((r) =>
      ['/', '/pricing', '/features', '/faq', '/about', '/analytics', '/blog', '/af', '/af/en/pricing', '/af/ps'].includes(
        r.path,
      ),
    ),
    all: rows,
  }

  writeFileSync('scripts/_seo_crawl_report.json', JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report.totals, null, 2))
  console.log('privacy', report.privacyRedirect)
  console.log('invalids', report.invalids)
  console.log('noH1', report.noH1Paths.slice(0, 30))
  console.log('thin count', report.thinPaths.length)
  console.log('Wrote scripts/_seo_crawl_report.json')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
