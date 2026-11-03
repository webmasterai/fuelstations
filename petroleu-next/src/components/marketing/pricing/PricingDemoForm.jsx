'use client'

import { useState } from 'react'
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { cmsPost } from '../../../services/cmsApi'
import { useMarketLocale } from '../../../context/MarketLocaleContext'
import { pricingThemed } from '../../../content/pricingThemedContent'

const inputClass =
  'w-full rounded-md border border-border bg-card px-3.5 py-2.5 text-sm text-foreground shadow-sm outline-none placeholder:text-muted-foreground transition-colors focus:border-ring focus:ring-2 focus:ring-ring/20'

function leadEmailFromForm({ phone, station, city }) {
  const digits = String(phone || '').replace(/\D/g, '')
  if (digits) return `wa.${digits}@leads.petroleu.com`
  const slug = String(station || city || 'lead')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)
  return `${slug || 'lead'}@leads.petroleu.com`
}

export function PricingDemoForm() {
  const { market, locale } = useMarketLocale()
  const { demo } = pricingThemed
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    name: '',
    phone: '',
    station: '',
    omc: '',
    city: '',
    stations: '',
    plan: '',
  })

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }))

  const onSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!form.station.trim() || !form.omc || !form.city.trim()) {
      setError('Please fill pump / station name, OMC, and city.')
      return
    }
    setSubmitting(true)
    try {
      const message = [
        `OMC: ${form.omc}`,
        form.stations ? `Stations: ${form.stations}` : null,
        form.plan ? `Interested plan: ${form.plan}` : null,
        'Source: pricing page guided demo',
        form.phone
          ? 'Contact preference: WhatsApp / phone'
          : 'Contact preference: follow up on station details',
      ]
        .filter(Boolean)
        .join(' · ')

      const res = await cmsPost('/contact', {
        full_name: form.name.trim() || form.station.trim(),
        email: leadEmailFromForm(form),
        phone: form.phone.trim() || null,
        company: form.station.trim(),
        stations: form.stations || null,
        city: form.city.trim(),
        address: null,
        message,
        market,
        locale,
        source: 'website-pk-pricing-demo',
      })
      if (res?.success === false) {
        setError(res?.message || 'Something went wrong.')
        setSubmitting(false)
        return
      }
      setSuccess(true)
      setForm({ name: '', phone: '', station: '', omc: '', city: '', stations: '', plan: '' })
    } catch (err) {
      setError(err.response?.data?.message || 'An unexpected error occurred.')
    } finally {
      setSubmitting(false)
    }
  }

  if (success) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="mx-auto flex max-w-2xl flex-col items-center rounded-2xl border border-emerald-200 bg-emerald-50/50 p-8 text-center shadow-sm sm:p-12"
      >
        <CheckCircle2 className="mb-3 h-12 w-12 text-emerald-600" />
        <p className="text-xl font-bold text-foreground">Demo request received</p>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          Thank you — our consultant will confirm your details on a short WhatsApp call, then schedule
          your guided walkthrough.
        </p>
        <button
          type="button"
          onClick={() => setSuccess(false)}
          className="mt-6 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"
        >
          Submit another request
        </button>
      </div>
    )
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="mx-auto grid w-full max-w-3xl grid-cols-1 gap-4 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8 lg:grid-cols-2"
    >
      {error ? (
        <div className="col-span-full flex items-center gap-2 rounded-md border border-destructive/20 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      ) : null}

      <input
        className={inputClass}
        placeholder="Your name"
        value={form.name}
        onChange={(e) => set('name', e.target.value)}
        autoComplete="name"
      />
      <input
        className={inputClass}
        placeholder="Mobile / WhatsApp"
        value={form.phone}
        onChange={(e) => set('phone', e.target.value)}
        autoComplete="tel"
      />
      <input
        className={inputClass}
        placeholder="Pump / station name *"
        value={form.station}
        onChange={(e) => set('station', e.target.value)}
        required
        aria-required="true"
      />
      <select
        className={inputClass}
        value={form.omc}
        onChange={(e) => set('omc', e.target.value)}
        required
        aria-required="true"
      >
        <option value="">OMC *</option>
        {demo.omcOptions.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <input
        className={inputClass}
        placeholder="City *"
        value={form.city}
        onChange={(e) => set('city', e.target.value)}
        required
        aria-required="true"
      />
      <select
        className={inputClass}
        value={form.stations}
        onChange={(e) => set('stations', e.target.value)}
      >
        <option value="">Number of stations</option>
        {demo.stationOptions.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <select
        className={`${inputClass} lg:col-span-2`}
        value={form.plan}
        onChange={(e) => set('plan', e.target.value)}
      >
        <option value="">Interested plan</option>
        {demo.planOptions.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <button
        type="submit"
        disabled={submitting}
        className="col-span-full mt-2 inline-flex items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 text-base font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:opacity-50"
      >
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {demo.submit}
      </button>
    </form>
  )
}

export default PricingDemoForm
