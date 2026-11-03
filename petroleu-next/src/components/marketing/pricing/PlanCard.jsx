'use client'

import { Check } from 'lucide-react'
import { MBadge } from '../ui'

function featureText(feature) {
  return typeof feature === 'string' ? feature : feature.text
}

function isHeading(feature) {
  return typeof feature === 'object' && feature?.heading
}

export function PlanCard({ plan, yearly }) {
  const {
    name,
    forWhom,
    monthly,
    yearly: yearlyPrice,
    yearlySave,
    customPrice,
    customNote,
    customNoteSuffix,
    features,
    hardwareNote,
    hardwareExtra,
    cta,
    ctaHref,
    ctaVariant,
    popular,
    noBillingToggle,
  } = plan

  const priceLabel = noBillingToggle
    ? customPrice
    : yearly
      ? yearlyPrice
      : monthly
  const period = noBillingToggle ? null : yearly ? '/year' : '/month'
  const saveLine = noBillingToggle
    ? null
    : yearly
      ? yearlySave
      : ''

  const btnClass =
    ctaVariant === 'primary' || popular
      ? 'bg-primary text-primary-foreground shadow-sm hover:bg-primary/90'
      : 'border border-border bg-card text-foreground shadow-sm hover:bg-muted'

  return (
    <article
      className={`relative flex h-full min-w-0 flex-col rounded-2xl bg-card p-6 shadow-sm transition-all sm:p-7 ${
        popular
          ? 'z-[1] border-2 border-primary shadow-xl ring-2 ring-primary/20 xl:-translate-y-2'
          : 'border border-border hover:border-primary/40 hover:shadow-md'
      }`}
    >
      {popular ? (
        <MBadge className="absolute -top-3 left-1/2 z-[2] -translate-x-1/2 shadow-sm">
          MOST POPULAR
        </MBadge>
      ) : null}

      <div className="flex flex-col">
        <h3 className="text-xl font-bold text-foreground">{name}</h3>
        <p className="mt-1 text-sm text-muted-foreground md:min-h-[40px]">{forWhom}</p>

        <div className="mt-4 break-words text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {priceLabel}
          {period ? <span className="ml-1 text-sm font-normal text-muted-foreground">{period}</span> : null}
        </div>

        <div className="mt-1 min-h-[20px] text-xs">
          {noBillingToggle ? (
            <p className="text-muted-foreground">
              <b className="font-semibold text-foreground">{customNote}</b> {customNoteSuffix}
            </p>
          ) : (
            <p className="font-medium text-emerald-600">{saveLine || '\u00A0'}</p>
          )}
        </div>
      </div>

      <ul className="mt-6 flex-1 list-none space-y-3 p-0 text-sm">
        {features.map((feature, i) => {
          const text = featureText(feature)
          if (isHeading(feature)) {
            return (
              <li key={i} className="pt-2 font-semibold text-foreground">
                {text}
              </li>
            )
          }
          return (
            <li key={i} className="flex items-start gap-2.5">
              <div className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary/10">
                <Check className="h-2.5 w-2.5 text-primary" />
              </div>
              <span className="leading-snug text-muted-foreground">{text}</span>
            </li>
          )
        })}
      </ul>

      {hardwareNote ? (
        <div className="mt-4 rounded-xl border border-border bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">✔ {hardwareNote}</span>
          {hardwareExtra ? (
            <>
              <br />
              <span>{hardwareExtra}</span>
            </>
          ) : null}
        </div>
      ) : null}

      <a
        href={ctaHref}
        className={`mt-6 inline-flex w-full items-center justify-center rounded-md px-4 py-2.5 text-center text-sm font-semibold transition ${btnClass}`}
      >
        {cta}
      </a>
    </article>
  )
}

export default PlanCard
