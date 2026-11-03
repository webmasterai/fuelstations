'use client'

import { useState } from 'react'
import { Check } from 'lucide-react'
import { SiteHeader } from '../SiteHeader'
import { SiteFooter } from '../SiteFooter'
import { MarketingSeo } from '../MarketingSeo'
import {
  MarketingFaqJsonLd,
  MarketingPageJsonLd,
  MarketingPricingOffersJsonLd,
} from '../MarketingJsonLd'
import { WhatsAppWidget } from '../WhatsAppWidget'
import { pricingThemed } from '../../../content/pricingThemedContent'
import { PlanCard } from './PlanCard'
import { PricingToggle } from './PricingToggle'
import { TestimonialCard } from './TestimonialCard'
import { FaqItem } from './FaqItem'
import { PricingDemoForm } from './PricingDemoForm'

const wrap = 'mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8'
const sectionPad = 'py-16 sm:py-20'

/** Static offers for PK themed pricing JSON-LD (matches HTML prices). */
const THEMED_OFFERS = [
  { plan_id: 'lite', name: 'Lite', price: 1999, currency: 'PKR' },
  { plan_id: 'professional', name: 'Professional', price: 3999, currency: 'PKR' },
  { plan_id: 'automation', name: 'Automation Station', price: 9999, currency: 'PKR' },
]

export function PricingThemedPage() {
  const [yearly, setYearly] = useState(false)
  const c = pricingThemed
  const faqForLd = c.faq.items.map(({ question, answer }) => ({ question, answer }))

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <MarketingSeo
        path="/pricing"
        title="Petroleu Pricing | Petrol Pump Software Plans in Pakistan"
        description="Petroleu petrol pump software plans for Pakistan: Lite PKR 1,999/mo, Professional PKR 3,999/mo, Automation Station PKR 9,999/mo. Guided 30-day pilot, money-back guarantee. Book a demo."
      />
      <MarketingPageJsonLd path="/pricing" />
      <MarketingFaqJsonLd faqs={faqForLd} />
      <MarketingPricingOffersJsonLd
        plans={THEMED_OFFERS}
        currency="PKR"
        pagePath="/pricing"
        includeYearly={false}
      />
      <SiteHeader topBarVariant="pricing" />

      <main className="min-w-0 flex-1">
        {/* Hero */}
        <header className="relative overflow-hidden bg-gradient-to-br from-background via-background to-accent/5 py-16 text-center sm:py-24">
          <div className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute start-1/4 top-0 h-96 w-96 rounded-full bg-primary/10 blur-3xl" />
            <div className="absolute bottom-0 end-1/4 h-96 w-96 rounded-full bg-accent/10 blur-3xl" />
          </div>
          <div className={wrap}>
            <h1 className="text-balance text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              {c.hero.title}
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-pretty text-lg text-muted-foreground sm:text-xl">
              {c.hero.subtitle}
            </p>
            <p className="mt-3 text-base font-medium italic text-primary">{c.hero.urdu}</p>
            <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <a
                href="#demo"
                className="inline-flex w-full items-center justify-center rounded-md bg-primary px-6 py-3 text-base font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 sm:w-auto"
              >
                {c.hero.primaryCta}
              </a>
              <a
                href={c.hero.phoneHref}
                className="inline-flex w-full items-center justify-center rounded-md border border-border bg-card px-6 py-3 text-base font-semibold text-foreground shadow-sm transition hover:bg-muted sm:w-auto"
              >
                {c.hero.secondaryCta}
              </a>
            </div>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-6">
              {c.hero.trust.map((item) => (
                <span key={item} className="inline-flex max-w-full items-center gap-2">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10">
                    <Check className="h-3 w-3 text-primary" aria-hidden />
                  </div>
                  <span>{item}</span>
                </span>
              ))}
            </div>
          </div>
        </header>

        {/* Leaks */}
        <section className={`${sectionPad} bg-background`}>
          <div className={wrap}>
            <div className="text-center">
              <h2 className="text-balance text-3xl font-bold text-foreground sm:text-4xl">
                {c.leaks.title}
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-pretty text-lg text-muted-foreground">
                {c.leaks.subtitle}
              </p>
            </div>
            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
              {c.leaks.items.map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-border bg-card p-6 shadow-sm transition-all hover:border-primary/50 hover:shadow-md"
                >
                  <div className="text-3xl" aria-hidden>
                    {item.icon}
                  </div>
                  <h3 className="mt-3 text-lg font-semibold text-foreground">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                </div>
              ))}
            </div>
            <div className="mt-8 rounded-xl border border-primary/20 border-l-4 border-l-primary bg-primary/5 p-5 text-sm leading-relaxed text-foreground shadow-sm sm:text-base">
              <b className="font-semibold text-foreground">{c.leaks.roiPrefix}</b>
              {c.leaks.roiBody}
            </div>
          </div>
        </section>

        {/* Plans */}
        <section id="plans" className={`${sectionPad} bg-muted/30`}>
          <div className={wrap}>
            <div className="text-center">
              <h2 className="text-balance text-3xl font-bold text-foreground sm:text-4xl">
                {c.plans.title}
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-pretty text-lg text-muted-foreground">
                {c.plans.subtitleBefore}
                <b className="font-semibold text-foreground">{c.plans.subtitleBold}</b>
                {c.plans.subtitleAfter}
              </p>
            </div>
            <div className="mt-8">
              <PricingToggle yearly={yearly} onChange={setYearly} yearlyBadge={c.plans.yearlyBadge} />
            </div>
            {/* 1 col mobile · 2 tablet · 4 desktop; equal height rows with stretched cards */}
            <div className="grid grid-cols-1 items-stretch gap-6 pt-4 md:grid-cols-2 lg:grid-cols-4">
              {c.plans.items.map((plan) => (
                <PlanCard key={plan.id} plan={plan} yearly={yearly} />
              ))}
            </div>
          </div>
        </section>

        {/* Pilot */}
        <section id="pilot" className={`${sectionPad} bg-background`}>
          <div className={`${wrap} grid items-center gap-10 lg:grid-cols-2 lg:gap-12`}>
            <div>
              <h2 className="text-left text-balance text-3xl font-bold text-foreground sm:text-4xl">
                {c.pilot.title}
              </h2>
              <ul className="mt-6 list-none divide-y divide-border p-0">
                {c.pilot.items.map((item) => (
                  <li key={item.label} className="py-3 text-sm leading-relaxed text-muted-foreground">
                    <b className="font-semibold text-foreground">{item.label}</b>
                    {item.body}
                  </li>
                ))}
              </ul>
            </div>
            <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary to-primary/90 p-8 text-center text-primary-foreground shadow-xl">
              <div className="pointer-events-none absolute inset-0">
                <div className="absolute start-1/3 top-0 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
                <div className="absolute bottom-0 end-1/3 h-48 w-48 rounded-full bg-accent/20 blur-2xl" />
              </div>
              <div className="relative z-10">
                <div className="text-xs font-semibold uppercase tracking-wider text-primary-foreground/90">
                  {c.pilot.badgeEyebrow}
                </div>
                <div className="mt-2 text-3xl font-bold leading-tight text-white sm:text-4xl">
                  {c.pilot.badgeTitle}
                </div>
                <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-white/95">
                  {c.pilot.badgeBody}
                </p>
                <a
                  href="#demo"
                  className="mt-6 inline-flex items-center justify-center rounded-md bg-card px-6 py-3 text-sm font-semibold text-foreground shadow transition hover:bg-muted"
                >
                  {c.pilot.badgeCta}
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Why */}
        <section className={`${sectionPad} bg-muted/30`}>
          <div className={wrap}>
            <div className="text-center">
              <h2 className="text-balance text-3xl font-bold text-foreground sm:text-4xl">
                {c.why.title}
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-pretty text-lg text-muted-foreground">
                {c.why.subtitle}
              </p>
            </div>
            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
              {c.why.items.map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-border bg-card p-6 shadow-sm transition-all hover:border-primary/50 hover:shadow-md"
                >
                  <h3 className="text-lg font-semibold text-foreground">
                    <span aria-hidden>{item.icon} </span>
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                </div>
              ))}
            </div>
            <p className="mx-auto mt-8 max-w-2xl text-center text-sm text-muted-foreground">
              {c.why.attribution}
            </p>
          </div>
        </section>

        {/* Trust + reviews + OMC */}
        <section className={`${sectionPad} bg-background`}>
          <div className={wrap}>
            <div className="text-center">
              <h2 className="text-balance text-3xl font-bold text-foreground sm:text-4xl">
                {c.trust.title}
              </h2>
            </div>
            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-3">
              {c.trust.stats.map((stat) => (
                <div
                  key={stat.value}
                  className="rounded-2xl border border-border bg-card p-6 text-center shadow-sm"
                >
                  <div className="break-words text-3xl font-bold text-foreground sm:text-4xl">
                    {stat.value}
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">{stat.label}</p>
                </div>
              ))}
            </div>
            {/* Testimonials */}
            <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
              {c.trust.reviews.map((review) => (
                <TestimonialCard key={review.name} {...review} />
              ))}
            </div>
            {/* OMC Logos */}
            <div className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:mx-auto lg:max-w-3xl">
              {c.trust.omcLogos.map((logo) => (
                <div
                  key={logo.name}
                  className="group flex h-24 items-center justify-center rounded-xl border border-border bg-card px-4 py-3 shadow-sm transition-all hover:border-primary/50 hover:shadow-md"
                >
                  <img
                    src={logo.src}
                    alt={`${logo.name} logo`}
                    width={160}
                    height={80}
                    loading="lazy"
                    decoding="async"
                    className="max-h-12 w-auto max-w-full object-contain grayscale transition duration-300 group-hover:grayscale-0"
                    onError={(e) => {
                      if (logo.fallback && e.currentTarget.src !== logo.fallback) {
                        e.currentTarget.src = logo.fallback
                      }
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Demo form */}
        <section id="demo" className={`${sectionPad} bg-muted/30`}>
          <div className={wrap}>
            <div className="text-center">
              <h2 className="text-balance text-3xl font-bold text-foreground sm:text-4xl">
                {c.demo.title}
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-pretty text-lg text-muted-foreground">
                {c.demo.subtitle}
              </p>
            </div>
            <div className="mt-10">
              <PricingDemoForm />
            </div>
            <p className="mx-auto mt-6 max-w-2xl text-center text-xs leading-relaxed text-muted-foreground">
              {c.demo.noteBefore}
              <b className="font-semibold text-foreground">{c.demo.noteSandbox}</b>
              {c.demo.noteAfter}
              <b className="font-semibold text-foreground">{c.demo.phone}</b>
              {' · '}
              <b className="font-semibold text-foreground">{c.demo.email}</b>
            </p>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className={`${sectionPad} bg-background`}>
          <div className={wrap}>
            <div className="text-center">
              <h2 className="mb-10 text-balance text-3xl font-bold text-foreground sm:text-4xl">
                {c.faq.title}
              </h2>
            </div>
            <div className="mx-auto max-w-3xl divide-y divide-border rounded-2xl border border-border bg-card px-6 py-2 shadow-sm">
              {c.faq.items.map((item) => (
                <FaqItem
                  key={item.question}
                  question={item.question}
                  answer={item.answer}
                  defaultOpen={Boolean(item.open)}
                />
              ))}
            </div>
          </div>
        </section>

        {/* Brand CTA band */}
        <section className="relative overflow-hidden bg-primary py-20 text-center text-primary-foreground">
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute start-1/3 top-0 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
            <div className="absolute bottom-0 end-1/3 h-96 w-96 rounded-full bg-accent/20 blur-3xl" />
          </div>
          <div className={`relative z-10 ${wrap}`}>
            <h2 className="text-balance text-3xl font-bold text-primary-foreground sm:text-4xl">
              {c.cta.title}
            </h2>
            <p className="mt-3 text-lg italic text-primary-foreground/90">{c.cta.urdu}</p>
            <div className="mt-8 flex justify-center">
              <a
                href="#demo"
                className="inline-flex items-center justify-center rounded-md bg-card px-6 py-3 text-base font-semibold text-foreground shadow-lg transition hover:bg-muted"
              >
                {c.cta.button}
              </a>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
      <WhatsAppWidget />
    </div>
  )
}

export default PricingThemedPage
