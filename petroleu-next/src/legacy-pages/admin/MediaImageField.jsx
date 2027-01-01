import { useCallback, useEffect, useMemo, useState } from 'react'
import { adminGet } from '../../services/cmsAdminApi'

function asList(res) {
  if (Array.isArray(res)) return res
  if (res && Array.isArray(res.data)) return res.data
  return []
}

function readableName(url, media) {
  if (media?.filename) return media.filename
  if (media?.title) return media.title
  if (!url) return ''
  try {
    const path = String(url).split('?')[0]
    const parts = path.split('/').filter(Boolean)
    return decodeURIComponent(parts[parts.length - 1] || path)
  } catch {
    return String(url)
  }
}

const fieldCls = 'admin-input'
const btnOutline = 'admin-btn-secondary text-xs'

/**
 * Media Library image field: preview + choose/remove.
 * Shows readable filename and clean path. Optionally persists media id.
 */
export default function MediaImageField({
  label = 'Image',
  url,
  alt,
  mediaId = null,
  market = null,
  onChangeUrl,
  onChangeAlt,
  onChangeMediaId,
  showRawUrl = true,
}) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = {}
      if (market) params.market = market
      const res = await adminGet('/media', { params })
      setItems(asList(res))
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Failed to load media')
    } finally {
      setLoading(false)
    }
  }, [market])

  useEffect(() => {
    if (open) load()
  }, [open, load])

  const matched = useMemo(() => {
    if (!url && mediaId == null) return null
    return (
      items.find((m) => mediaId != null && Number(m.id) === Number(mediaId)) ||
      items.find((m) => m.url && url && m.url === url) ||
      null
    )
  }, [items, mediaId, url])

  // Load once when we need filename for current selection (closed picker)
  useEffect(() => {
    if (!url || items.length) return
    let cancelled = false
    ;(async () => {
      try {
        const params = {}
        if (market) params.market = market
        const res = await adminGet('/media', { params })
        if (!cancelled) setItems(asList(res))
      } catch {
        /* ignore */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [url, market, items.length])

  const filtered = items.filter((m) => {
    if (!q.trim()) return true
    const term = q.toLowerCase()
    return (
      String(m.filename || '').toLowerCase().includes(term) ||
      String(m.title || '').toLowerCase().includes(term) ||
      String(m.alt_text || '').toLowerCase().includes(term) ||
      String(m.url || '').toLowerCase().includes(term)
    )
  })

  const fileLabel = readableName(url, matched)

  function selectMedia(m) {
    onChangeUrl(m.url || '')
    if (onChangeAlt && (m.alt_text || m.title)) {
      onChangeAlt(m.alt_text || m.title || '')
    }
    if (onChangeMediaId) onChangeMediaId(m.id ?? null)
    setOpen(false)
  }

  function clearMedia() {
    onChangeUrl('')
    if (onChangeAlt) onChangeAlt('')
    if (onChangeMediaId) onChangeMediaId(null)
  }

  return (
    <div className="sm:col-span-2 space-y-2 rounded-md border border-border/60 p-3">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      {url ? (
        <div className="flex flex-wrap items-start gap-3">
          <img
            src={url}
            alt={alt || ''}
            className="h-20 w-28 rounded border border-border object-contain bg-[#faf6f1]"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="truncate text-xs font-medium text-foreground">{fileLabel || 'Selected image'}</p>
            <p className="truncate font-mono text-[10px] text-muted-foreground">{url}</p>
            {mediaId != null && mediaId !== '' ? (
              <p className="text-[10px] text-muted-foreground">Media id: {mediaId}</p>
            ) : null}
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" className={btnOutline} onClick={() => setOpen(true)}>
                Choose from Media
              </button>
              <button type="button" className={btnOutline} onClick={clearMedia}>
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-xs text-muted-foreground">No image selected</span>
          <button type="button" className={btnOutline} onClick={() => setOpen(true)}>
            Choose from Media
          </button>
        </div>
      )}

      <label className="block text-xs">
        <span className="text-muted-foreground">Image alt</span>
        <input
          className={fieldCls + ' mt-1'}
          value={alt || ''}
          onChange={(e) => onChangeAlt?.(e.target.value)}
        />
      </label>

      {showRawUrl ? (
        <label className="block text-xs">
          <span className="text-muted-foreground">URL / path</span>
          <input
            className={fieldCls + ' mt-1 font-mono text-[10px]'}
            value={url || ''}
            onChange={(e) => {
              onChangeUrl(e.target.value)
              if (onChangeMediaId) onChangeMediaId(null)
            }}
            placeholder="/media/fuelstation-logo.png"
          />
        </label>
      ) : null}

      {open ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[80vh] w-full max-w-2xl overflow-hidden rounded-xl border border-border bg-white shadow-xl flex flex-col">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
              <h3 className="text-sm font-semibold">Media Library</h3>
              <button type="button" className={btnOutline} onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
            <div className="px-4 py-2">
              <input
                className={fieldCls}
                placeholder="Search media…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            {error ? <p className="px-4 text-xs text-destructive">{error}</p> : null}
            <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
              {loading ? (
                <p className="text-xs text-muted-foreground col-span-full">Loading…</p>
              ) : filtered.length === 0 ? (
                <p className="text-xs text-muted-foreground col-span-full">No media found</p>
              ) : (
                filtered.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className="rounded-lg border border-border p-2 text-left hover:border-primary hover:bg-orange-50/40"
                    onClick={() => selectMedia(m)}
                  >
                    {m.url ? (
                      <img
                        src={m.url}
                        alt={m.alt_text || m.filename || ''}
                        className="mb-2 h-20 w-full object-contain rounded bg-[#faf6f1]"
                      />
                    ) : (
                      <div className="mb-2 h-20 rounded bg-muted" />
                    )}
                    <p className="truncate text-[10px] font-medium">{m.title || m.filename}</p>
                    <p className="truncate text-[9px] text-muted-foreground">{m.url}</p>
                  </button>
                ))
              )}
            </div>
            <div className="border-t border-border px-4 py-2 text-[10px] text-muted-foreground">
              Upload new files under Website → Media, then select them here.
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
