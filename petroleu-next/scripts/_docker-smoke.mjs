const port = process.env.PORT || '3055'
const B = `http://127.0.0.1:${port}`
let fail = 0
function check(name, ok, detail = '') {
  if (!ok) {
    console.log('FAIL', name, detail)
    fail++
  } else console.log('PASS', name, detail)
}

const health = await fetch(B + '/api/health')
check('health', health.status === 200, await health.text())

const pricing = await fetch(B + '/pricing')
const html = await pricing.text()
check('pricing 200', pricing.status === 200, String(html.length))
check('has 1999', /1,?999/.test(html))
check('has 3999', /3,?999/.test(html))
check('has 9999', /9,?999/.test(html))
check('no stale 6999', !/6,?999/.test(html))

const home = await fetch(B + '/')
check('home 200', home.status === 200)

const nf = await fetch(B + '/no-page-abc-xyz')
check('404', nf.status === 404, String(nf.status))

const cssHref = (html.match(/\/_next\/static\/css\/[^"']+\.css/) || [])[0]
if (cssHref) {
  const css = await fetch(B + cssHref)
  check('css', css.status === 200 && String(css.headers.get('content-type') || '').includes('text/css'))
} else check('css', false, 'missing link')

process.exit(fail ? 1 : 0)
