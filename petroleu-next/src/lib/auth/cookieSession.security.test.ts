import assert from 'node:assert/strict'
import { describe, it, beforeEach } from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'path'
import {
  checkLoginRateLimit,
  recordLoginFailure,
  recordLoginSuccess,
  resetLoginRateLimitStateForTests,
  LOGIN_RATE_LIMIT_MESSAGE,
  normalizeLoginEmail,
  clientIpFromHeaders,
} from './loginRateLimit'
import { resolveCookieSecure } from './cookieSecure'
import {
  redactPreviewTokenInText,
  previewTokenLogSafe,
  PREVIEW_REFERRER_POLICY,
} from './previewLogSafe'
import {
  sanitizeNavigationMutation,
  sanitizeSettingsMutation,
  sanitizeMediaMutation,
} from '../cms/mutationValidation'

const ROOT = path.join(process.cwd())

describe('cookie Secure flag (protocol-aware)', () => {
  it('keeps Secure on https production site URL', () => {
    assert.equal(
      resolveCookieSecure({
        NODE_ENV: 'production',
        NEXT_PUBLIC_SITE_URL: 'https://petroleu.com',
      }),
      true,
    )
  })

  it('allows non-Secure cookies for local HTTP even if NODE_ENV=production', () => {
    assert.equal(
      resolveCookieSecure({
        NODE_ENV: 'production',
        NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
      }),
      false,
    )
  })

  it('honors CMS_COOKIE_SECURE override', () => {
    assert.equal(
      resolveCookieSecure({
        NODE_ENV: 'production',
        NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
        CMS_COOKIE_SECURE: 'true',
      }),
      true,
    )
    assert.equal(
      resolveCookieSecure({
        NODE_ENV: 'production',
        NEXT_PUBLIC_SITE_URL: 'https://petroleu.com',
        CMS_COOKIE_SECURE: 'false',
      }),
      false,
    )
  })
})

describe('cookie-only CMS auth (client contract)', () => {
  it('cmsAdminApi does not store JWT in localStorage and uses credentials', () => {
    const src = readFileSync(path.join(ROOT, 'src/services/cmsAdminApi.js'), 'utf8')
    assert.match(src, /withCredentials:\s*true/)
    assert.doesNotMatch(src, /localStorage\.setItem\(\s*['"]cms_admin_token['"]/)
    assert.doesNotMatch(src, /Authorization\s*=\s*`Bearer/)
    assert.match(src, /clearLegacyClientTokens/)
  })

  it('login route must not return browser-readable token field in handler source', () => {
    const src = readFileSync(path.join(ROOT, 'src/app/api/cms/[...path]/route.ts'), 'utf8')
    // Cookie-only: response payload builds user without token:
    assert.match(src, /Cookie-only browser session/)
    assert.match(src, /setSessionCookie\(token\)/)
    // Must not assign token into login JSON payload
    assert.doesNotMatch(src, /return ok\(\s*\{\s*token\s*,/)
  })

  it('production CMS auth does not accept Authorization Bearer', () => {
    const sessionSrc = readFileSync(path.join(ROOT, 'src/lib/auth/session.ts'), 'utf8')
    assert.match(sessionSrc, /Bearer is intentionally not accepted/)
    assert.doesNotMatch(sessionSrc, /authHeader\?\.startsWith\(\s*['"]Bearer /)
    const routeSrc = readFileSync(path.join(ROOT, 'src/app/api/cms/[...path]/route.ts'), 'utf8')
    assert.match(routeSrc, /Bearer Authorization is not accepted/)
  })

  it('AdminLayout restores session via /me and clears legacy tokens', () => {
    const src = readFileSync(path.join(ROOT, 'src/legacy-pages/admin/AdminLayout.jsx'), 'utf8')
    assert.match(src, /adminGet\(\s*['"]\/me['"]\s*\)/)
    assert.match(src, /clearLegacyClientTokens/)
  })
})

describe('login rate limiting', () => {
  beforeEach(() => {
    resetLoginRateLimitStateForTests()
  })

  it('allows normal login attempts', () => {
    const r = checkLoginRateLimit({ ip: '1.2.3.4', email: 'a@example.com' })
    assert.equal(r.ok, true)
  })

  it('returns 429-shaped limit after repeated failures for same IP+email', () => {
    const env = { CMS_LOGIN_MAX_FAILURES: '3', CMS_LOGIN_WINDOW_MS: '600000', CMS_LOGIN_IP_MAX_FAILURES: '100' }
    const opts = { ip: '10.0.0.1', email: 'victim@example.com', env }
    for (let i = 0; i < 3; i++) {
      recordLoginFailure(opts)
    }
    const limited = checkLoginRateLimit(opts)
    assert.equal(limited.ok, false)
    if (!limited.ok) {
      assert.ok(limited.retryAfterSec >= 1)
      assert.equal(limited.reason, 'email')
    }
  })

  it('successful login clears email bucket so account is not permanently locked', () => {
    const env = { CMS_LOGIN_MAX_FAILURES: '2', CMS_LOGIN_WINDOW_MS: '600000', CMS_LOGIN_IP_MAX_FAILURES: '100' }
    const opts = { ip: '10.0.0.2', email: 'ok@example.com', env }
    recordLoginFailure(opts)
    recordLoginFailure(opts)
    assert.equal(checkLoginRateLimit(opts).ok, false)
    recordLoginSuccess(opts)
    assert.equal(checkLoginRateLimit(opts).ok, true)
  })

  it('rate-limit message does not reveal account existence', () => {
    assert.equal(/exist|unknown|invalid email|not found/i.test(LOGIN_RATE_LIMIT_MESSAGE), false)
    assert.equal(normalizeLoginEmail('  A@Ex.Com '), 'a@ex.com')
  })

  it('reads client IP from forwarded headers safely', () => {
    const ip = clientIpFromHeaders({
      get: (n) => (n === 'x-forwarded-for' ? '203.0.113.9, 10.0.0.1' : null),
    })
    assert.equal(ip, '203.0.113.9')
  })
})

describe('preview token leakage hardening', () => {
  it('uses no-referrer referrer policy constant', () => {
    assert.equal(PREVIEW_REFERRER_POLICY, 'no-referrer')
  })

  it('redacts preview tokens from log text', () => {
    const url = '/api/cms/draft-preview?token=eyJhbGciOiJIUzI1NiJ9.abc.def&market=pk'
    const redacted = redactPreviewTokenInText(url)
    assert.match(redacted, /token=\[REDACTED\]/)
    assert.equal(redacted.includes('eyJhbGciOiJIUzI1NiJ9'), false)
    assert.equal(previewTokenLogSafe('eyJhbGciOiJIUzI1NiJ9.abc.def').includes('eyJhbGci'), false)
  })

  it('draft-preview handler sets Referrer-Policy no-referrer', () => {
    const src = readFileSync(path.join(ROOT, 'src/app/api/cms/[...path]/route.ts'), 'utf8')
    assert.match(src, /Referrer-Policy/)
    assert.match(src, /PREVIEW_REFERRER_POLICY/)
    assert.match(src, /previewTokenLogSafe/)
  })
})

describe('navigation/settings/media mutation validation', () => {
  it('rejects unexpected privileged fields on navigation', () => {
    const r = sanitizeNavigationMutation({
      market_code: 'pk',
      locale_code: 'en-PK',
      location: 'header',
      label: 'Home',
      passwordHash: 'x',
    })
    assert.equal(r.ok, false)
  })

  it('rejects invalid navigation location/status', () => {
    assert.equal(
      sanitizeNavigationMutation({
        market_code: 'pk',
        locale_code: 'en-PK',
        location: 'evil',
        label: 'x',
      }).ok,
      false,
    )
    assert.equal(
      sanitizeNavigationMutation({
        market_code: 'pk',
        locale_code: 'en-PK',
        location: 'header',
        label: 'x',
        status: 'superuser',
      }).ok,
      false,
    )
  })

  it('accepts valid navigation mutation', () => {
    const r = sanitizeNavigationMutation(
      {
        market_code: 'pk',
        locale_code: 'en-PK',
        location: 'header',
        label: 'Features',
        url: '/features',
        status: 'published',
        sort_order: 1,
      },
      { requireMarketLocale: true },
    )
    assert.equal(r.ok, true)
  })

  it('rejects invalid settings key / protected fields', () => {
    assert.equal(
      sanitizeSettingsMutation({
        market_code: 'pk',
        key: 'bad key!',
        value: '1',
      }).ok,
      false,
    )
    assert.equal(
      sanitizeSettingsMutation({
        market_code: 'pk',
        key: 'site_name',
        value: 'Petroleu',
        passwordHash: 'nope',
      }).ok,
      false,
    )
  })

  it('rejects media PUT that tries to rewrite storage path/url', () => {
    const r = sanitizeMediaMutation({
      alt_text: 'ok',
      path: '../users.json',
      url: '/evil',
    })
    assert.equal(r.ok, false)
  })

  it('accepts media metadata-only updates', () => {
    const r = sanitizeMediaMutation({ alt_text: 'Hero', caption: 'Cap', title: 'T' })
    assert.equal(r.ok, true)
  })
})
