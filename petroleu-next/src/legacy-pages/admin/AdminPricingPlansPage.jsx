'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { adminGet, adminPut } from '../../services/cmsAdminApi'

const MARKETS = [
  { code: 'pk', label: 'Pakistan' },
  { code: 'af', label: 'Afghanistan' },
]

function blankPlan(id, order) {
  return {
    id,
    monthly: '',
    yearly: '',
    userLimit: '',
    enabled: true,
    sort_order: order,
    defaultName: id,
  }
}

function planHasYearlyAmount(plan) {
  const s = String(plan?.yearly || '').trim()
  if (!s) return false
  if (/call|contact|special|custom|quote/i.test(s)) return false
  return /\d/.test(s)
}

export default function AdminPricingPlansPage() {
  const [tab, setTab] = useState('pk')
  const [form, setForm] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [okMsg, setOkMsg] = useState('')

  const load = useCallback(async (market) => {
    setLoading(true)
    setError('')
    setOkMsg('')
    try {
      const data = await adminGet(`/market-pricing/${market}`)
      setForm(data)
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Failed to load market pricing')
      setForm(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load(tab)
  }, [tab, load])

  const yearlyPricesConfigured = useMemo(
    () => (form?.plans || []).some((p) => p.enabled !== false && planHasYearlyAmount(p)),
    [form],
  )

  function updatePlan(index, patch) {
    setForm((f) => {
      if (!f) return f
      const plans = [...(f.plans || [])]
      plans[index] = { ...plans[index], ...patch }
      return { ...f, plans }
    })
  }

  function addPlan() {
    setForm((f) => {
      if (!f) return f
      const n = (f.plans || []).length + 1
      return { ...f, plans: [...(f.plans || []), blankPlan(`plan-${n}`, n)] }
    })
  }

  async function save(e) {
    e.preventDefault()
    if (!form) return
    setSaving(true)
    setError('')
    setOkMsg('')
    try {
      const res = await adminPut(`/market-pricing/${tab}`, form)
      setForm(res)
      setOkMsg('Saved. Public pricing pages use this market record immediately (no rebuild).')
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Pricing</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          One price book per market. Language versions only change plan titles/features — not amounts.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {MARKETS.map((m) => (
          <button
            key={m.code}
            type="button"
            onClick={() => setTab(m.code)}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === m.code ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {tab === 'af' ? (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-foreground">
          <strong>Used by all Afghanistan language versions</strong> (English, Dari, Pashto). Edit
          amounts once here — do not maintain separate EN/Dari/Pashto prices.
        </div>
      ) : null}

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {okMsg ? <p className="text-sm text-green-700 dark:text-green-400">{okMsg}</p> : null}

      {loading || !form ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <form onSubmit={save} className="space-y-6">
          <section className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Currency</span>
              <input
                className="w-full rounded-md border border-border bg-background px-3 py-2"
                value={form.currency || ''}
                onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
                placeholder={tab === 'pk' ? 'PKR' : 'AFN or PKR (owner confirm)'}
              />
            </label>
            <label className="flex items-center gap-2 pt-6 text-sm">
              <input
                type="checkbox"
                checked={!!form.pricesConfirmed}
                onChange={(e) => setForm((f) => ({ ...f, pricesConfirmed: e.target.checked }))}
              />
              Prices confirmed (enables Offer schema + price meta when checked)
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.monthlyEnabled !== false}
                onChange={(e) => setForm((f) => ({ ...f, monthlyEnabled: e.target.checked }))}
              />
              Monthly enabled
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={!!form.yearlyEnabled}
                onChange={(e) => setForm((f) => ({ ...f, yearlyEnabled: e.target.checked }))}
              />
              Yearly enabled
            </label>
            {!yearlyPricesConfigured || !form.yearlyEnabled ? (
              <p className="sm:col-span-2 text-sm text-amber-800 dark:text-amber-300">
                Yearly pricing not configured
                {!yearlyPricesConfigured
                  ? ' — enter yearly amounts for at least one enabled plan.'
                  : ' — turn on “Yearly enabled” after amounts are filled.'}
              </p>
            ) : null}
          </section>

          <section className="space-y-3 rounded-xl border border-border bg-card p-4">
            <h2 className="text-lg font-semibold">Trial claim</h2>
            <p className="text-xs text-muted-foreground">
              SEO audit marked the 14-day trial as owner-confirmation required. Keep visible text only
              if intentional; uncheck “Trial confirmed” until verified.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={!!form.trialEnabled}
                  onChange={(e) => setForm((f) => ({ ...f, trialEnabled: e.target.checked }))}
                />
                Trial enabled (show trial text on pricing)
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={!!form.trialConfirmed}
                  onChange={(e) => setForm((f) => ({ ...f, trialConfirmed: e.target.checked }))}
                />
                Trial confirmed by owner
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Trial days</span>
                <input
                  type="number"
                  className="w-full rounded-md border border-border bg-background px-3 py-2"
                  value={form.trialDays ?? ''}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      trialDays: e.target.value === '' ? null : Number(e.target.value),
                    }))
                  }
                />
              </label>
              <label className="block text-sm sm:col-span-2">
                <span className="mb-1 block font-medium">Trial text</span>
                <input
                  className="w-full rounded-md border border-border bg-background px-3 py-2"
                  value={form.trialText || ''}
                  onChange={(e) => setForm((f) => ({ ...f, trialText: e.target.value }))}
                />
              </label>
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Plans</h2>
              <button
                type="button"
                onClick={addPlan}
                className="rounded-md border border-border px-3 py-1.5 text-sm"
              >
                Add plan
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-border bg-muted/50">
                  <tr>
                    <th className="px-3 py-2 font-medium">Plan</th>
                    <th className="px-3 py-2 font-medium">Monthly</th>
                    <th className="px-3 py-2 font-medium">Yearly</th>
                    <th className="px-3 py-2 font-medium">Users</th>
                    <th className="px-3 py-2 font-medium">Enabled</th>
                  </tr>
                </thead>
                <tbody>
                  {(form.plans || []).map((plan, index) => (
                    <tr key={`${plan.id}-${index}`} className="border-b border-border last:border-0">
                      <td className="px-3 py-2 align-top">
                        <input
                          className="mb-1 w-full rounded-md border border-border bg-background px-2 py-1.5"
                          value={plan.defaultName || ''}
                          onChange={(e) => updatePlan(index, { defaultName: e.target.value })}
                          placeholder="Display name"
                        />
                        <input
                          className="w-full rounded-md border border-border bg-background px-2 py-1 text-xs text-muted-foreground"
                          value={plan.id || ''}
                          onChange={(e) => updatePlan(index, { id: e.target.value })}
                          placeholder="plan id"
                        />
                      </td>
                      <td className="px-3 py-2 align-top">
                        <input
                          className="w-full rounded-md border border-border bg-background px-2 py-1.5"
                          value={plan.monthly || ''}
                          onChange={(e) => updatePlan(index, { monthly: e.target.value })}
                          placeholder="1999"
                        />
                      </td>
                      <td className="px-3 py-2 align-top">
                        <input
                          className="w-full rounded-md border border-border bg-background px-2 py-1.5"
                          value={plan.yearly || ''}
                          onChange={(e) => updatePlan(index, { yearly: e.target.value })}
                          placeholder="Leave blank"
                        />
                      </td>
                      <td className="px-3 py-2 align-top">
                        <input
                          className="w-full rounded-md border border-border bg-background px-2 py-1.5"
                          value={plan.userLimit || ''}
                          onChange={(e) => updatePlan(index, { userLimit: e.target.value })}
                        />
                      </td>
                      <td className="px-3 py-2 align-top">
                        <input
                          type="checkbox"
                          checked={plan.enabled !== false}
                          onChange={(e) => updatePlan(index, { enabled: e.target.checked })}
                          aria-label={`Enable ${plan.defaultName || plan.id}`}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save market pricing'}
          </button>
        </form>
      )}
    </div>
  )
}
