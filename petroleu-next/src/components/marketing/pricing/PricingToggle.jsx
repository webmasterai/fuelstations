'use client'

/**
 * Monthly / Yearly billing toggle aligned with Petroleu theme tokens.
 */
export function PricingToggle({ yearly, onChange, yearlyBadge }) {
  return (
    <div className="mb-8 flex justify-center px-1 sm:mb-10">
      <div className="inline-flex max-w-full flex-wrap justify-center rounded-full border border-border bg-muted/60 p-1 shadow-sm">
        <button
          type="button"
          onClick={() => onChange(false)}
          className={`rounded-full px-5 py-2 text-sm font-semibold transition-all ${
            !yearly
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
          aria-pressed={!yearly}
        >
          Monthly
        </button>
        <button
          type="button"
          onClick={() => onChange(true)}
          className={`inline-flex items-center rounded-full px-5 py-2 text-sm font-semibold transition-all ${
            yearly
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
          aria-pressed={yearly}
        >
          Yearly
          <span
            className={`ml-1.5 rounded-full px-2 py-0.5 text-xs font-semibold ${
              yearly
                ? 'bg-primary-foreground/20 text-primary-foreground'
                : 'bg-primary/10 text-primary'
            }`}
          >
            {yearlyBadge}
          </span>
        </button>
      </div>
    </div>
  )
}

export default PricingToggle
