import { findAll, writeJson } from '../storage/jsonStore'
import { hashPassword, type CmsUser } from './session'
import {
  isProductionBuildPhase,
  isProductionRuntime,
  resolveBootstrapAdminPassword,
} from './secrets'

/**
 * If users.json is empty, create one bootstrap CMS admin.
 * Requires CMS_ADMIN_PASSWORD (no hardcoded / default password).
 * Never overwrites existing users. Never logs the password.
 */
export async function ensureDefaultAdmin(): Promise<{
  created: boolean
  email?: string
  reason: string
}> {
  const users = await findAll<CmsUser>('users')
  if (users.length > 0) {
    return { created: false, reason: 'users already present' }
  }

  const passwordResult = resolveBootstrapAdminPassword()
  if (!passwordResult.ok) {
    const message = `[cms] Bootstrap admin refused: ${passwordResult.reason}. Set a strong CMS_ADMIN_PASSWORD (and preferably CMS_ADMIN_EMAIL) when users.json is empty.`
    if (isProductionRuntime() && !isProductionBuildPhase()) {
      console.error(message)
      throw new Error(
        'CMS_ADMIN_PASSWORD is required to bootstrap the admin user in production. Refusing insecure default credentials.',
      )
    }
    console.error(message)
    return { created: false, reason: passwordResult.reason }
  }

  const email = (process.env.CMS_ADMIN_EMAIL || '').trim().toLowerCase()
  if (!email) {
    const reason = 'CMS_ADMIN_EMAIL missing'
    const message = `[cms] Bootstrap admin refused: ${reason}.`
    if (isProductionRuntime() && !isProductionBuildPhase()) {
      console.error(message)
      throw new Error(
        'CMS_ADMIN_EMAIL is required to bootstrap the admin user in production.',
      )
    }
    console.error(message)
    return { created: false, reason }
  }

  const name = (process.env.CMS_ADMIN_NAME || 'CMS Admin').trim() || 'CMS Admin'

  const row: CmsUser = {
    id: 1,
    name,
    email,
    passwordHash: await hashPassword(passwordResult.password),
    role: 'super_admin',
    isActive: true,
    assignedMarkets: null,
    assignedLocales: null,
  }

  await writeJson('users', [row])
  console.info(`[cms] Bootstrap admin created: ${email}`)
  return { created: true, email, reason: 'created bootstrap admin' }
}
