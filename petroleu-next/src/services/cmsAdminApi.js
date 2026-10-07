import axios from 'axios'

const base = '/api/cms'
const LEGACY_TOKEN_KEYS = ['cms_admin_token']

/**
 * CMS admin API client — cookie session only (HttpOnly).
 * Never stores JWT in localStorage/sessionStorage; never sends Authorization Bearer.
 */
export const cmsAdminApi = axios.create({
  baseURL: `${base}/admin`,
  headers: { Accept: 'application/json' },
  withCredentials: true,
})

/** Remove any legacy browser-readable tokens from prior releases. */
export function clearLegacyClientTokens() {
  if (typeof window === 'undefined') return
  try {
    for (const key of LEGACY_TOKEN_KEYS) {
      localStorage.removeItem(key)
      sessionStorage.removeItem(key)
    }
  } catch {
    /* private mode / quota */
  }
}

/** @deprecated Cookie-only auth — always returns null. Clears legacy storage. */
export function setAdminToken(_token) {
  clearLegacyClientTokens()
}

/** @deprecated Cookie-only auth — always returns null. */
export function getAdminToken() {
  clearLegacyClientTokens()
  return null
}

export function hasBrowserReadableAuthToken() {
  if (typeof window === 'undefined') return false
  try {
    return LEGACY_TOKEN_KEYS.some(
      (key) => Boolean(localStorage.getItem(key) || sessionStorage.getItem(key)),
    )
  } catch {
    return false
  }
}

export async function adminLogin(email, password) {
  clearLegacyClientTokens()
  const { data } = await cmsAdminApi.post('/login', { email, password })
  const payload = data?.data ?? data
  // Ignore any token field if a proxy/old server still returns one.
  clearLegacyClientTokens()
  return payload
}

export async function adminLogout() {
  try {
    await cmsAdminApi.post('/logout')
  } finally {
    clearLegacyClientTokens()
  }
}

export async function adminGet(path, config) {
  const { data } = await cmsAdminApi.get(path, config)
  return data?.data !== undefined ? data.data : data
}

export async function adminPost(path, body, config) {
  const { data } = await cmsAdminApi.post(path, body, config)
  return data?.data !== undefined ? data.data : data
}

export async function adminPut(path, body, config) {
  const { data } = await cmsAdminApi.put(path, body, config)
  return data?.data !== undefined ? data.data : data
}

export async function adminDelete(path, config) {
  const { data } = await cmsAdminApi.delete(path, config)
  return data?.data !== undefined ? data.data : data
}
