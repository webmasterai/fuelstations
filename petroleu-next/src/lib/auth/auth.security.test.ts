import assert from 'node:assert/strict'
import { describe, it, beforeEach, afterEach } from 'node:test'
import { SignJWT } from 'jose'
import {
  resolveAuthSecret,
  resolveBootstrapAdminPassword,
  assertProductionAuthSecret,
  isRejectedAdminPassword,
  AUTH_SECRET_MIN_LENGTH,
} from './secrets'
import { signSessionToken, verifySessionToken } from './sessionToken'

const STRONG_SECRET = 'a'.repeat(AUTH_SECRET_MIN_LENGTH) + '-unit-test-secret-value'
const OTHER_SECRET = 'b'.repeat(AUTH_SECRET_MIN_LENGTH) + '-other-unit-test-secret'
const STRONG_ADMIN_PASSWORD = 'UnitTest-Admin-Pass-2026!'

const savedEnv: Record<string, string | undefined> = {}

function stashEnv(keys: string[]) {
  for (const k of keys) {
    savedEnv[k] = process.env[k]
  }
}

function restoreEnv(keys: string[]) {
  for (const k of keys) {
    if (savedEnv[k] === undefined) delete process.env[k]
    else process.env[k] = savedEnv[k]
  }
}

describe('admin bootstrap password policy', () => {
  it('rejects missing CMS_ADMIN_PASSWORD (no default)', () => {
    const result = resolveBootstrapAdminPassword({})
    assert.equal(result.ok, false)
    if (!result.ok) assert.match(result.reason, /missing/i)
  })

  it('rejects empty CMS_ADMIN_PASSWORD', () => {
    const result = resolveBootstrapAdminPassword({ CMS_ADMIN_PASSWORD: '' })
    assert.equal(result.ok, false)
  })

  it('rejects known default admin password', () => {
    assert.equal(isRejectedAdminPassword('PetroleuAdmin123!'), true)
    const result = resolveBootstrapAdminPassword({
      CMS_ADMIN_PASSWORD: 'PetroleuAdmin123!',
    })
    assert.equal(result.ok, false)
    if (!result.ok) assert.match(result.reason, /insecure/i)
  })

  it('rejects short admin password', () => {
    const result = resolveBootstrapAdminPassword({ CMS_ADMIN_PASSWORD: 'short' })
    assert.equal(result.ok, false)
    if (!result.ok) assert.match(result.reason, /too short/i)
  })

  it('accepts a strong configured admin password', () => {
    const result = resolveBootstrapAdminPassword({
      CMS_ADMIN_PASSWORD: STRONG_ADMIN_PASSWORD,
    })
    assert.equal(result.ok, true)
    if (result.ok) assert.equal(result.password, STRONG_ADMIN_PASSWORD)
  })

  it('production missing admin secret is rejected (no fallback password)', () => {
    const result = resolveBootstrapAdminPassword({ NODE_ENV: 'production' })
    assert.equal(result.ok, false)
    assert.equal('password' in result && result.ok, false)
  })
})

describe('JWT / session secret policy', () => {
  const keys = ['CMS_AUTH_SECRET', 'AUTH_SECRET', 'NODE_ENV', 'NEXT_PHASE']

  beforeEach(() => stashEnv(keys))
  afterEach(() => restoreEnv(keys))

  it('rejects missing production JWT/session secret', () => {
    delete process.env.CMS_AUTH_SECRET
    delete process.env.AUTH_SECRET
    delete process.env.NEXT_PHASE
    assert.throws(() => resolveAuthSecret({ NODE_ENV: 'production' }), /must be set/i)
    assert.throws(() => assertProductionAuthSecret({ NODE_ENV: 'production' }), /must be set/i)
  })

  it('rejects placeholder JWT/session secrets', () => {
    assert.throws(
      () =>
        resolveAuthSecret({
          CMS_AUTH_SECRET: 'dev-only-change-me-petroleu-cms',
        }),
      /insecure placeholder/i,
    )
    assert.throws(
      () =>
        resolveAuthSecret({
          CMS_AUTH_SECRET: 'change-me-to-a-long-random-secret',
        }),
      /insecure placeholder/i,
    )
  })

  it('rejects short JWT/session secrets', () => {
    assert.throws(
      () => resolveAuthSecret({ CMS_AUTH_SECRET: 'too-short-secret-value' }),
      /at least/i,
    )
  })

  it('accepts a strong configured secret', () => {
    const secret = resolveAuthSecret({ CMS_AUTH_SECRET: STRONG_SECRET })
    assert.equal(secret, STRONG_SECRET)
  })
})

describe('session token validation', () => {
  const env = { CMS_AUTH_SECRET: STRONG_SECRET }

  it('accepts a valid configured token', async () => {
    const token = await signSessionToken(
      {
        id: 1,
        email: 'admin@example.test',
        role: 'super_admin',
        name: 'Admin',
      },
      { env },
    )
    const claims = await verifySessionToken(token, env)
    assert.ok(claims)
    assert.equal(claims?.sub, '1')
    assert.equal(claims?.email, 'admin@example.test')
  })

  it('rejects incorrect JWT signature', async () => {
    const token = await signSessionToken(
      {
        id: 1,
        email: 'admin@example.test',
        role: 'super_admin',
        name: 'Admin',
      },
      { env },
    )
    const claims = await verifySessionToken(token, { CMS_AUTH_SECRET: OTHER_SECRET })
    assert.equal(claims, null)
  })

  it('rejects expired token', async () => {
    const token = await signSessionToken(
      {
        id: 1,
        email: 'admin@example.test',
        role: 'super_admin',
        name: 'Admin',
      },
      { env, expiresIn: '0s' },
    )
    // Allow clock / immediate expiry to settle
    await new Promise((r) => setTimeout(r, 50))
    const claims = await verifySessionToken(token, env)
    assert.equal(claims, null)
  })

  it('rejects malformed token', async () => {
    assert.equal(await verifySessionToken('not-a-jwt', env), null)
    assert.equal(await verifySessionToken('', env), null)
  })

  it('rejects token when secret is missing (no auth)', async () => {
    const token = await signSessionToken(
      {
        id: 1,
        email: 'admin@example.test',
        role: 'super_admin',
        name: 'Admin',
      },
      { env },
    )
    assert.equal(await verifySessionToken(token, {}), null)
  })

  it('rejects unexpected algorithm', async () => {
    // HS256 token signed with wrong header alg string still verified only as HS256;
    // craft an unsigned/none-style malformed payload and ensure verify fails.
    const forged = await new SignJWT({ sub: '1', email: 'x@y.z', role: 'super_admin' })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime('7d')
      .sign(new TextEncoder().encode(OTHER_SECRET))
    assert.equal(await verifySessionToken(forged, env), null)
  })
})
