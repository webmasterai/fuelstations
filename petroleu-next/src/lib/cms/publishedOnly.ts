/**
 * Public CMS responses may only include published + enabled content.
 * Missing/blank/unknown status is treated as NOT public (deny by default).
 */

export type PublishableRecord = {
  status?: string | null
  is_enabled?: boolean | null
  isEnabled?: boolean | null
}

/** True only when status is exactly published and not explicitly disabled. */
export function isPubliclyVisibleRecord(row: PublishableRecord | null | undefined): boolean {
  if (!row) return false
  const status = String(row.status ?? '').trim().toLowerCase()
  if (status !== 'published') return false
  const enabled = row.is_enabled ?? row.isEnabled
  if (enabled === false) return false
  return true
}

export function filterPublicRecords<T extends PublishableRecord>(rows: T[]): T[] {
  return rows.filter((r) => isPubliclyVisibleRecord(r))
}
