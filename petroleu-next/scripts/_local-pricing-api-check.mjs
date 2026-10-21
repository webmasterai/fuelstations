const B = process.env.BASE_URL || 'http://127.0.0.1:3020'

async function j(p) {
  const r = await fetch(B + p)
  return { status: r.status, body: await r.json() }
}

function summarize(label, body) {
  const rows = body.data || []
  console.log(label, 'count=' + rows.length)
  for (const r of rows) {
    console.log(
      ' ',
      r.plan_id || r.id,
      'price=' + r.price,
      'yearly=' + (r.price_yearly || ''),
      'name=' + String(r.name || '').slice(0, 48),
    )
  }
  return rows
}

const pk = await j('/api/cms/pricing?market=pk')
const af = await j('/api/cms/pricing?market=af')
const afEn = await j('/api/cms/pricing?market=af&locale=en-AF')
const afFa = await j('/api/cms/pricing?market=af&locale=fa-AF')
const afPs = await j('/api/cms/pricing?market=af&locale=ps-AF')

const pkRows = summarize('PK', pk.body)
const afRows = summarize('AF default', af.body)
summarize('AF en', afEn.body)
summarize('AF fa', afFa.body)
summarize('AF ps', afPs.body)

const pkAuto = pkRows.find((x) => String(x.plan_id || '') === 'automation' || /Automation/i.test(x.name || ''))
const afAuto = afRows.find((x) => String(x.plan_id || '') === 'automation' || /Automation|اتوماسیون|اتومات/i.test(x.name || ''))

let fail = 0
function check(name, cond, detail = '') {
  if (!cond) {
    console.log('FAIL', name, detail)
    fail++
  } else console.log('PASS', name, detail)
}

check('PK automation 9999', String(pkAuto?.price || '').replace(/,/g, '') === '9999', String(pkAuto?.price))
check('PK no stale 6999', String(pkAuto?.price || '').replace(/,/g, '') !== '6999')
check('AF automation 9999', String(afAuto?.price || '').replace(/,/g, '') === '9999', String(afAuto?.price))

const afAmounts = (rows) =>
  rows
    .map((r) => String(r.price || '').replace(/[^\d]/g, ''))
    .filter(Boolean)
    .join(',')
check('AF locales same numeric book', afAmounts(afEn.body.data) === afAmounts(afFa.body.data) && afAmounts(afFa.body.data) === afAmounts(afPs.body.data), afAmounts(afEn.body.data))

const html = await (await fetch(B + '/pricing')).text()
const offerPrices = [...html.matchAll(/"@type"\s*:\s*"Offer"[\s\S]{0,180}?"price"\s*:\s*"([^"]+)"/g)].map((m) => m[1])
console.log('PK Offer prices', offerPrices)
check('schema has 9999', offerPrices.includes('9999') || offerPrices.includes('9,999'))
check('schema no stale 6999', !offerPrices.includes('6999') && !offerPrices.includes('6,999'))
check('schema no 0', !offerPrices.includes('0'))

const cssHref = (html.match(/\/_next\/static\/css\/[^"']+\.css/) || [])[0]
const css = cssHref ? await fetch(B + cssHref) : { status: 0, headers: new Map() }
check('CSS loads', css.status === 200 && String(css.headers.get('content-type') || '').includes('css'), cssHref + ' ' + css.status)

const admin = await fetch(B + '/admin', { redirect: 'manual' })
const adminText = await admin.text()
check('admin reachable', admin.status === 200 || admin.status === 307 || admin.status === 302 || /login|password|admin/i.test(adminText), 'status ' + admin.status)

const contact = await (await fetch(B + '/af/en/pricing')).text()
const contactLeak = /Contact for pricing/i.test(contact) && /9,?999/.test(contact)
// Allow Contact only on multi card — fail if Lite/Pro/Auto show contact
const badContact = /Lite[\s\S]{0,300}Contact for pricing|Professional[\s\S]{0,300}Contact for pricing|Automation[\s\S]{0,300}Contact for pricing/i.test(contact)
check('AF EN no contact-for-priced plans', !badContact)

process.exit(fail ? 1 : 0)
