'use client'

import { Link } from 'react-router-dom'
import { ArrowRight, MessageCircle } from 'lucide-react'
import { SiteHeader } from '../../components/marketing/SiteHeader'
import { SiteFooter } from '../../components/marketing/SiteFooter'
import { MarketingSeo } from '../../components/marketing/MarketingSeo'
import {
  MarketingFaqJsonLd,
  MarketingPageJsonLd,
  MarketingPricingOffersJsonLd,
} from '../../components/marketing/MarketingJsonLd'
import { PricingSection } from '../../components/marketing/PricingSection'
import { PricingThemedPage } from '../../components/marketing/pricing/PricingThemedPage'
import { MBadge, MButton } from '../../components/marketing/ui'
import { PRICING_FAQS } from '../../content/pricingFaqs'
import { pkPricingCostFaqAnswer } from '../../config/pricingSource'
import { websiteContent } from '../../content/websiteContent'
import { usePageHero } from '../../hooks/usePageHero'
import { useUiCopy } from '../../hooks/useUiCopy'
import { useCmsQuery } from '../../hooks/useCmsQuery'
import { useCmsList } from '../../hooks/useCmsList'
import { formatMoney } from '../../lib/cms/marketPricingDisplay'
import { useMarketLocale } from '../../context/MarketLocaleContext'
import { marketPath } from '../../utils/marketPath'

function buildCostAnswerFromPlans(plans, currency) {
  const byId = Object.fromEntries((plans || []).map((p) => [p.plan_id || p.id, p]))
  const lite = byId.lite
  const pro = byId.professional
  const auto = byId.automation
  if (!lite?.price || !pro?.price || !auto?.price) return pkPricingCostFaqAnswer()
  const cur = currency || 'PKR'
  return `Petroleu plans start from ${formatMoney(lite.price, cur)}/month for Lite Version, ${formatMoney(pro.price, cur)}/month for Professional Version, and ${formatMoney(auto.price, cur)}/month for Automation Station Version. Multi-station pricing is available on request.`
}

/** Afghanistan (and other non-PK) keeps CMS-driven pricing layout. */
function AfghanistanPricingPage() {
  const { isAfghanistan, mp, whatsappUrl: afWhatsapp, copy } = useUiCopy()
  const { routePrefix } = useMarketLocale()
  const hero = usePageHero('pricing', {
    badge: 'Best Pricing',
    title: 'Affordable Petrol Pump Software Pricing Plans',
    subtitle:
      'Choose the right Petroleu plan for nozzle sales, tank stock, credit billing, reports, automation, and mobile monitoring.',
  })
  const { data: marketMeta } = useCmsQuery(['market-pricing'], '/market-pricing', { staleTime: 30_000 })
  const { items: planRows } = useCmsList(['pricing-plans'], '/pricing', { fallback: [] })
  const { data: cmsPricingFaqs } = useCmsQuery(['faq', 'pricing'], '/faq', {
    config: { params: { page: 'pricing' } },
  })
  const costAnswer = buildCostAnswerFromPlans(planRows, marketMeta?.currency)
  const pricingFaqs = (
    Array.isArray(cmsPricingFaqs) && cmsPricingFaqs.length
      ? cmsPricingFaqs.map((f) => ({
          question: f.question || f.title,
          answer: f.answer || f.description || f.content,
        }))
      : isAfghanistan
        ? []
        : PRICING_FAQS
  ).map((f) => {
    const q = String(f.question || '')
    if (/how much|cost|price/i.test(q) && !isAfghanistan) {
      return { ...f, answer: costAnswer }
    }
    if (!isAfghanistan && /\b(1,?999|3,?999|6,?999|9,?999|11,?999)\b/.test(String(f.answer || ''))) {
      return { ...f, answer: costAnswer }
    }
    return f
  })

  const whatsappUrl = isAfghanistan
    ? afWhatsapp
    : `https://wa.me/${websiteContent.brand.whatsappNumber}?text=${encodeURIComponent(websiteContent.brand.whatsappMessage)}`

  const pricingPath = marketPath('/pricing', routePrefix)

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <MarketingSeo path="/pricing" />
      <MarketingPageJsonLd path="/pricing" />
      {!isAfghanistan && pricingFaqs.length > 0 ? <MarketingFaqJsonLd faqs={pricingFaqs} /> : null}
      {marketMeta?.offersSchemaAllowed ? (
        <MarketingPricingOffersJsonLd
          plans={planRows}
          currency={marketMeta.currency}
          pagePath={pricingPath}
          includeYearly={marketMeta.yearlySelectable === true}
        />
      ) : null}
      <SiteHeader />
      <main className="flex-1">
        <section className="bg-gradient-to-br from-primary/5 via-background to-accent/5 py-20">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
            {hero.badge ? (
              <MBadge variant="secondary" className="mb-4">
                {hero.badge}
              </MBadge>
            ) : null}
            <h1 className="text-balance text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
              {hero.title ||
                (isAfghanistan ? null : 'Affordable Petrol Pump Software Pricing Plans')}
            </h1>
            {hero.subtitle ? (
              <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg text-muted-foreground">
                {hero.subtitle}
              </p>
            ) : null}
          </div>
        </section>

        <PricingSection hideHeading pricingPageLayout />

        {!isAfghanistan && pricingFaqs.length > 0 ? (
          <section className="bg-background py-20">
            <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
              <div className="text-center">
                <p className="text-sm font-semibold uppercase tracking-wider text-primary">FAQ</p>
                <h2 className="mt-2 text-balance text-3xl font-bold text-foreground sm:text-4xl">
                  Pricing Questions
                </h2>
              </div>
              <div className="mt-12 divide-y divide-border rounded-2xl border border-border bg-card px-6">
                {pricingFaqs.map((faq) => (
                  <details key={faq.question} className="group py-2">
                    <summary className="cursor-pointer list-none py-4 text-left text-base font-medium text-foreground marker:content-none [&::-webkit-details-marker]:hidden">
                      {faq.question}
                    </summary>
                    <p className="pb-4 text-sm leading-relaxed text-muted-foreground">{faq.answer}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        <section className="relative overflow-hidden bg-primary py-20">
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute left-0 top-0 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
            <div className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-white/5 blur-3xl" />
          </div>
          <div className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
            {!isAfghanistan ? (
              <>
                <h2 className="bg-transparent text-3xl font-bold text-white sm:text-4xl">
                  Need Help Choosing the Right Plan?
                </h2>
                <p className="mx-auto mt-4 max-w-2xl text-lg text-white/90">
                  Talk to our team and choose the best Petroleu package for your fuel station.
                </p>
              </>
            ) : null}
            <div
              className={`flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center sm:justify-center ${isAfghanistan ? '' : 'mt-8'}`}
            >
              {whatsappUrl ? (
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="sm:w-auto">
                  <MButton variant="whatsapp" className="h-10 w-full gap-2 px-4 text-sm font-medium sm:w-auto">
                    <MessageCircle className="h-4 w-4" />
                    {copy.see_demo || (isAfghanistan ? null : 'WhatsApp Us') || 'WhatsApp'}
                  </MButton>
                </a>
              ) : null}
              <Link to={mp('/contact')} className="sm:w-auto">
                <MButton
                  variant="outline"
                  className="h-10 w-full gap-2 border-2 border-white bg-transparent px-4 text-sm font-medium text-white hover:bg-white/10 sm:w-auto"
                >
                  {copy.contact_sales || (isAfghanistan ? null : 'Book a Demo') || 'Contact'}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </MButton>
              </Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}

export default function PricingMarketingPage() {
  const { isAfghanistan } = useMarketLocale()
  if (isAfghanistan) return <AfghanistanPricingPage />
  return <PricingThemedPage />
}
