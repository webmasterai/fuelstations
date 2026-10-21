import { useEffect, useState } from 'react'
import { Check, MessageCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { MButton, MBadge } from './ui'
import { websiteContent } from '../../content/websiteContent'
import { useMarketLocale } from '../../context/MarketLocaleContext'
import { useSectionHeading } from '../../hooks/useSectionHeading'
import { useUiCopy } from '../../hooks/useUiCopy'
import { useCmsList } from '../../hooks/useCmsList'
import { useCmsQuery } from '../../hooks/useCmsQuery'
import { PETROLEU_PRICING_PLANS, formatPlanPrice, planShowsPeriod } from '../../content/petroleuPricingPlans'

function resolveDisplayPrice(plan, labels) {
  const raw = String(plan.price || '').trim()
  if (planShowsPeriod(raw)) {
    return { text: formatPlanPrice(raw, plan.currency || labels.currency || ''), showPeriod: true }
  }
  // Empty / generic contact → locale contact-for-pricing (only when no amount).
  if (!raw || /^contact for pricing$/i.test(raw)) {
    return {
      text: labels.contact_for_pricing || raw || '',
      showPeriod: false,
    }
  }
  // Special/custom plans → locale "call for special prices" (not English market sentinel).
  if (/call|special|custom|quote|سفارشی|دودیز/i.test(raw)) {
    return {
      text: labels.call_for_special || raw,
      showPeriod: false,
    }
  }
  return { text: formatPlanPrice(raw, plan.currency || labels.currency || ''), showPeriod: false }
}

function PricingPlanCard({ plan, isYearly, whatsappUrl, labels }) {
  const currency = plan.currency || labels.currency || ''
  const cardClass = plan.popular
    ? 'relative h-full rounded-2xl border bg-card p-8 border-primary shadow-xl ring-2 ring-primary'
    : 'relative h-full rounded-2xl border border-border bg-card p-8'

  const buttonVariant = plan.popular ? 'default' : 'secondary'
  const contactSales = plan.cta_text || labels.contact_sales || labels.get_started || ''
  const mostPopular = plan.badge || labels.most_popular || ''
  const ctaHref = plan.cta_link || null
  const { text: priceText, showPeriod } = resolveDisplayPrice({ ...plan, currency }, labels)
  // Screenshot layout: custom/multi plans lead with "Call for special prices" as the heading.
  const specialHeadingOnly =
    !showPeriod &&
    !!priceText &&
    /call for special|special prices|سفارشی|دودیز/i.test(priceText)

  return (
    <div className={cardClass}>
      {plan.popular && mostPopular ? (
        <MBadge className="absolute -top-3 start-1/2 -translate-x-1/2 rtl:translate-x-1/2">
          {mostPopular}
        </MBadge>
      ) : null}

      <div className="text-center">
        {specialHeadingOnly ? (
          <h3 className="text-3xl font-bold text-foreground sm:text-4xl">{priceText}</h3>
        ) : (
          <>
            <h3 className="text-xl font-semibold text-foreground">{plan.name}</h3>
            {plan.description ? (
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{plan.description}</p>
            ) : null}
            <div className="mt-6">
              <span className="text-4xl font-bold text-foreground">{priceText}</span>
              {showPeriod ? (
                <span className="text-muted-foreground">
                  {plan.price_suffix ||
                    (isYearly ? labels.per_year : labels.per_month) ||
                    ''}
                </span>
              ) : null}
            </div>
          </>
        )}
      </div>

      <ul className="mt-8 space-y-3">
        {plan.features.map((feature, featureIndex) => (
          <li key={featureIndex} className="flex items-center gap-3">
            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10">
              <Check className="h-3 w-3 text-primary" />
            </div>
            <span className="text-sm text-foreground">{feature}</span>
          </li>
        ))}
      </ul>

      {whatsappUrl && !ctaHref ? (
        <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
          <MButton className="mt-8 w-full gap-2" variant={buttonVariant}>
            <MessageCircle className="h-4 w-4" />
            {contactSales}
          </MButton>
        </a>
      ) : ctaHref?.startsWith('http') ? (
        <a href={ctaHref} target="_blank" rel="noopener noreferrer">
          <MButton className="mt-8 w-full gap-2" variant={buttonVariant}>
            <MessageCircle className="h-4 w-4" />
            {contactSales}
          </MButton>
        </a>
      ) : (
        <Link to={ctaHref || labels.contactPath || '/contact'}>
          <MButton className="mt-8 w-full gap-2" variant={buttonVariant}>
            <MessageCircle className="h-4 w-4" />
            {contactSales}
          </MButton>
        </Link>
      )}
    </div>
  )
}

function normalizeFeatures(raw) {
  if (!Array.isArray(raw)) return []
  return raw
    .map((f) => {
      if (typeof f === 'string') return f
      if (f?.is_included === false) return null
      return f?.feature_text || f?.text || f?.label || ''
    })
    .filter(Boolean)
}

function mapPlans(rows, yearlyMode, periodSuffix) {
  return rows.map((p) => {
    const monthly = p.price ?? p.monthly_price ?? p.amount ?? ''
    const yearly = p.price_yearly || p.priceYearly || p.yearly_price || ''
    const price = yearlyMode ? yearly : monthly
    return {
      id: p.id || p.plan_id,
      plan_id: p.plan_id,
      name: p.name || p.title || p.heading || '',
      price,
      price_on_request: yearlyMode
        ? !planShowsPeriod(yearly)
        : !!(p.price_on_request || !planShowsPeriod(monthly)),
      price_suffix: periodSuffix,
      currency: p.currency || '',
      description: p.description || p.subheading || '',
      features: normalizeFeatures(p.features),
      popular: !!(p.is_popular ?? p.popular),
      // Never inject English badge — card uses locale most_popular when popular.
      badge: typeof p.badge === 'string' ? p.badge : '',
      cta_text: p.cta_text || p.link_label || p.primary_button || '',
      cta_link: p.cta_link || p.link_url || '',
    }
  })
}

export function PricingSection({ hideHeading = false, staticOnly = false }) {
  const [isYearly, setIsYearly] = useState(false)
  const { market } = useMarketLocale()
  const { copy, mp, whatsappUrl: afWhatsapp, isAfghanistan } = useUiCopy()
  const { data: marketMeta } = useCmsQuery(['market-pricing'], '/market-pricing', {
    enabled: !staticOnly,
    staleTime: 30_000,
  })
  const trialSubtitle =
    marketMeta?.trialEnabled && marketMeta?.trialText
      ? marketMeta.trialText
      : market === 'af'
        ? ''
        : 'Choose the plan that fits your fuel station.'
  const heading = useSectionHeading('pricing', {
    eyebrow: isAfghanistan ? '' : 'Best Pricing',
    title: isAfghanistan ? '' : 'Simple, Transparent Pricing',
    subtitle: trialSubtitle || (isAfghanistan ? '' : 'Choose the plan that fits your fuel station.'),
  })

  // Amounts come from market-pricing (merged server-side into /pricing). Locale only supplies copy.
  const { items: cmsRows, fromCms } = useCmsList(['pricing-plans'], '/pricing', {
    enabled: !staticOnly,
    fallback: [],
  })

  const monthSuffix = copy.per_month || (isAfghanistan ? '' : '/month')
  const yearSuffix = copy.per_year || (isAfghanistan ? '' : '/year')

  const monthly = staticOnly
    ? PETROLEU_PRICING_PLANS.monthly
    : fromCms
      ? mapPlans(cmsRows, false, monthSuffix)
      : []

  const yearly = staticOnly
    ? PETROLEU_PRICING_PLANS.yearly
    : fromCms
      ? mapPlans(cmsRows, true, yearSuffix)
      : []

  // Always show Monthly / Yearly toggle; Yearly only activates when CMS has valid yearly prices.
  const yearlySelectable = staticOnly
    ? (PETROLEU_PRICING_PLANS.yearly || []).some((p) => planShowsPeriod(p.price))
    : marketMeta?.yearlySelectable === true

  useEffect(() => {
    if (!yearlySelectable && isYearly) setIsYearly(false)
  }, [yearlySelectable, isYearly])

  const plans = yearlySelectable && isYearly ? yearly : monthly
  if (!staticOnly && plans.length === 0) return null

  const whatsappUrl =
    market === 'af'
      ? afWhatsapp
      : `https://wa.me/${websiteContent.brand.whatsappNumber}?text=${encodeURIComponent(websiteContent.brand.whatsappMessage)}`

  const currency = marketMeta?.currency || (market === 'pk' ? 'PKR' : '')
  // AF: never fall back to English chrome labels — CMS settings must supply them.
  const labels = {
    contact_sales: copy.contact_sales || (isAfghanistan ? '' : 'Contact Sales'),
    get_started: copy.get_started || (isAfghanistan ? '' : 'Get Started'),
    most_popular: copy.most_popular || (isAfghanistan ? '' : 'Most Popular'),
    contact_for_pricing: copy.contact_for_pricing || (isAfghanistan ? '' : 'Contact for pricing'),
    call_for_special:
      copy.call_for_special || (isAfghanistan ? '' : 'Call for special prices'),
    per_month: monthSuffix,
    per_year: yearSuffix,
    contactPath: mp('/contact'),
    currency,
  }

  const monthlyLabel = copy.monthly || (isAfghanistan ? '' : 'Monthly')
  const yearlyLabel = copy.yearly || (isAfghanistan ? '' : 'Yearly')
  const saveLabel = copy.save_2_months || (isAfghanistan ? '' : 'Save 2 Months')
  const pricingNote =
    copy.pricing_note ||
    (isAfghanistan
      ? null
      : currency
        ? `All prices are in ${currency}. Need a custom plan?`
        : null)
  const contactUs = copy.contact_us || (isAfghanistan ? '' : 'Contact us')

  const row1 = plans.slice(0, 3)
  const row2 = plans.slice(3)

  return (
    <section id="pricing" className="bg-muted/30 py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {!hideHeading && (
          <div className="text-center">
            {heading.eyebrow ? (
              <p className="text-sm font-semibold uppercase tracking-wider text-primary">{heading.eyebrow}</p>
            ) : null}
            {heading.title ? (
              <h2 className="mt-2 text-balance text-3xl font-bold text-foreground sm:text-4xl">
                {heading.title}
              </h2>
            ) : null}
            {heading.subtitle ? (
              <p className="mx-auto mt-4 max-w-2xl text-pretty text-lg text-muted-foreground">
                {heading.subtitle}
              </p>
            ) : null}
          </div>
        )}

        <div
          className={`flex flex-wrap items-center justify-center gap-3 sm:gap-4 ${hideHeading ? 'mb-8' : 'mt-8'}`}
        >
          <span
            className={`shrink-0 whitespace-nowrap text-sm ${
              !isYearly ? 'font-semibold text-foreground' : 'text-muted-foreground'
            }`}
          >
            {monthlyLabel}
          </span>
          <button
            type="button"
            onClick={() => {
              if (!yearlySelectable) return
              setIsYearly((v) => !v)
            }}
            disabled={!yearlySelectable}
            aria-disabled={!yearlySelectable}
            title={yearlySelectable ? yearlyLabel : undefined}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center overflow-hidden rounded-full p-0.5 transition-colors ${
              isYearly ? 'bg-primary' : 'bg-muted-foreground/30'
            } ${!yearlySelectable ? 'cursor-not-allowed opacity-50' : ''}`}
            aria-label={yearlyLabel || 'billing period'}
            aria-pressed={isYearly}
          >
            <span
              className={`pointer-events-none block h-6 w-6 rounded-full bg-white shadow transition-transform duration-200 ease-out ${
                isYearly ? 'translate-x-5 rtl:-translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
          <span
            className={`shrink-0 whitespace-nowrap text-sm ${
              isYearly ? 'font-semibold text-foreground' : 'text-muted-foreground'
            } ${!yearlySelectable ? 'opacity-60' : ''}`}
          >
            {yearlyLabel}
          </span>
          {isYearly && yearlySelectable && saveLabel ? (
            <MBadge variant="secondary" className="shrink-0 bg-primary/20 text-primary">
              {saveLabel}
            </MBadge>
          ) : null}
        </div>

        {/* Row 1: up to 3 equal cards */}
        <div className="mt-12 mx-auto grid max-w-6xl grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {row1.map((plan, index) => (
            <PricingPlanCard
              key={plan.id || `${plan.name}-${index}`}
              plan={plan}
              isYearly={isYearly}
              whatsappUrl={whatsappUrl}
              labels={labels}
            />
          ))}
        </div>

        {/* Row 2: remaining cards — same card width, start-aligned (4th plan) */}
        {row2.length > 0 ? (
          <div className="mt-8 mx-auto grid max-w-6xl grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {row2.map((plan, index) => (
              <PricingPlanCard
                key={plan.id || `${plan.name}-r2-${index}`}
                plan={plan}
                isYearly={isYearly}
                whatsappUrl={whatsappUrl}
                labels={labels}
              />
            ))}
          </div>
        ) : null}

        {pricingNote ? (
          <p className="mt-12 text-center text-sm text-muted-foreground">
            {pricingNote}{' '}
            {contactUs ? (
              <Link to={mp('/contact')} className="ms-1 font-medium text-primary hover:underline">
                {contactUs}
              </Link>
            ) : null}
          </p>
        ) : null}
      </div>
    </section>
  )
}

export default PricingSection
