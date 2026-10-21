const BASE = process.env.BASE_URL || 'http://127.0.0.1:3020'
const results = []

async function get(path, opts = {}) {
  const res = await fetch(BASE + path, { redirect: opts.redirect || 'manual' })
  const text = await res.text()
  return {
    status: res.status,
    headers: Object.fromEntries(res.headers),
    text,
    location: res.headers.get('location'),
  }
}

function fail(name, msg) {
  results.push({ name, ok: false, msg })
  console.log('FAIL', name, msg)
}
function pass(name, msg = '') {
  results.push({ name, ok: true, msg })
  console.log('PASS', name, msg)
}

const pages = [
  '/',
  '/pricing',
  '/faq',
  '/contact',
  '/blog',
  '/features',
  '/about',
  '/af/en/pricing',
  '/af/pricing',
  '/af/ps/pricing',
  '/robots.txt',
  '/sitemap.xml',
  '/llms.txt',
]

for (const p of pages) {
  const r = await get(p, { redirect: 'follow' })
  if (r.status !== 200) fail('page ' + p, 'status ' + r.status)
  else pass('page ' + p, '200 ' + r.text.length + 'b')
}

const pk = await get('/pricing', { redirect: 'follow' })
const pkHtml = pk.text
if (!/1,?999/.test(pkHtml)) fail('PK lite', 'missing 1,999')
else pass('PK lite')
if (!/3,?999/.test(pkHtml)) fail('PK pro', 'missing 3,999')
else pass('PK pro')
if (!/9,?999/.test(pkHtml)) fail('PK auto', 'missing 9,999')
else pass('PK auto')
if ((pkHtml.match(/11,?999/g) || []).length) fail('PK no 11999', 'found')
else pass('PK no 11999')
if (/6,?999/.test(pkHtml)) fail('PK no stale 6999', 'found 6,999')
else pass('PK no stale 6999')

const afe = await get('/af/en/pricing', { redirect: 'follow' })
if (!/1,?999/.test(afe.text)) fail('AF EN lite', 'missing')
else pass('AF EN lite')
if (!/3,?999/.test(afe.text)) fail('AF EN pro', 'missing')
else pass('AF EN pro')
if (!/9,?999/.test(afe.text)) fail('AF EN auto', 'missing 9,999')
else pass('AF EN auto')
if (/6,?999/.test(afe.text)) fail('AF EN stale 6999', 'shows 6,999')
else pass('AF EN no stale 6999')

for (const path of ['/af/pricing', '/af/ps/pricing']) {
  const r = await get(path, { redirect: 'follow' })
  const ok = /1,?999/.test(r.text) && /3,?999/.test(r.text) && /9,?999/.test(r.text)
  if (!ok) fail(path + ' amounts', 'mismatch')
  else pass(path + ' amounts')
  const dir = /dir=["']rtl["']/i.test(r.text)
  if (!dir) fail(path + ' RTL', 'no rtl attr in HTML')
  else pass(path + ' RTL')
}

const home = await get('/', { redirect: 'follow' })
const canon =
  home.text.match(/rel=["']canonical["'][^>]*href=["']([^"']+)/i) ||
  home.text.match(/href=["']([^"']+)["'][^>]*rel=["']canonical["']/i)
if (!canon) fail('canonical', 'missing')
else if (/localhost|127\.0\.0\.1/i.test(canon[1])) fail('canonical', 'localhost ' + canon[1])
else pass('canonical', canon[1])
if (!/<h1[\s>]/i.test(home.text)) fail('H1', 'missing')
else pass('H1')
const title = home.text.match(/<title>([^<]+)<\/title>/i)
if (!title) fail('title', 'missing')
else pass('title', title[1].slice(0, 80))

const robots = await get('/robots.txt')
if (robots.status !== 200 || !/Sitemap:/i.test(robots.text)) fail('robots', String(robots.status))
else pass('robots')
const sm = await get('/sitemap.xml')
if (sm.status !== 200 || !/<urlset/i.test(sm.text)) fail('sitemap', String(sm.status))
else pass('sitemap')
const llms = await get('/llms.txt')
if (llms.status !== 200 || !/Petroleu/i.test(llms.text)) fail('llms', String(llms.status))
else pass('llms')

for (const p of [
  '/this-is-not-a-real-page-xyz',
  '/blog/not-a-real-slug-zzz',
  '/petrol-pump-software-notacity',
  '/af/en/not-a-real-page-zzz',
]) {
  const r = await get(p, { redirect: 'follow' })
  const softHome =
    r.status === 200 &&
    /Petrol Pump Software Pakistan/i.test(r.text) &&
    /Back to home/i.test(r.text) === false &&
    r.text.includes('fuel station')
  if (r.status === 404) pass('404 ' + p)
  else if (/Page not found|404/i.test(r.text) && r.status === 200) {
    // Next sometimes streams 404 UI with 200 in edge cases — still soft if homepage hero
    if (/nozzle readings|tank dipping/i.test(r.text) && !/Page not found/i.test(r.text)) {
      fail('404 ' + p, 'soft-200 homepage')
    } else fail('404 ' + p, 'UI looks 404 but status ' + r.status)
  } else fail('404 ' + p, 'status ' + r.status)
}

const assetRe = /(src|href)=["']([^"']+\.(?:css|js|png|jpg|jpeg|webp|svg|ico))["']/gi
const assets = new Set()
let m
while ((m = assetRe.exec(home.text))) {
  let u = m[2]
  if (u.startsWith('http') && !u.includes('127.0.0.1') && !u.includes('localhost')) continue
  if (u.startsWith('data:')) continue
  if (!u.startsWith('/')) u = '/' + u
  assets.add(u.split('?')[0])
}
let assetFails = 0
for (const a of [...assets].slice(0, 100)) {
  const r = await get(a)
  const ct = r.headers['content-type'] || ''
  if (r.status !== 200) {
    fail('asset ' + a, 'status ' + r.status)
    assetFails++
  } else if (/text\/html/i.test(ct) && /\.(css|js|png|jpg|jpeg|webp|svg)$/i.test(a)) {
    fail('asset ' + a, 'html for binary')
    assetFails++
  }
}
if (!assetFails) pass('assets sample', `${Math.min(assets.size, 100)}/${assets.size} ok`)

for (const path of ['/api/cms/pricing?market=pk', '/api/cms/pricing?market=af', '/api/health']) {
  const r = await get(path)
  if (r.status >= 500) fail('API ' + path, 'status ' + r.status)
  else pass('API ' + path, 'status ' + r.status + ' ' + r.text.slice(0, 80).replace(/\s+/g, ' '))
}

const failed = results.filter((r) => !r.ok)
console.log('\n==== SUMMARY', `${results.filter((r) => r.ok).length}/${results.length}`, 'failed=' + failed.length)
if (failed.length) console.log(JSON.stringify(failed, null, 2))
process.exit(failed.length ? 1 : 0)
