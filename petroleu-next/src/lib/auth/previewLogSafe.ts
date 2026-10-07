/**
 * Helpers to avoid leaking draft-preview JWT material into logs / referrers.
 */

const TOKEN_QUERY_RE = /([?&]token=)([^&#\s]+)/gi

/** Redact preview token query values for safe logging. */
export function redactPreviewTokenInText(input: string): string {
  if (!input) return input
  return String(input).replace(TOKEN_QUERY_RE, '$1[REDACTED]')
}

export function previewTokenLogSafe(token: string | null | undefined): string {
  if (!token) return '[empty]'
  const t = String(token)
  if (t.length <= 12) return '[REDACTED]'
  return `${t.slice(0, 4)}…[REDACTED]`
}

export const PREVIEW_REFERRER_POLICY = 'no-referrer'
