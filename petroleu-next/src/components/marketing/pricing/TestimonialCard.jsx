import { Quote } from 'lucide-react'

export function TestimonialCard({ quote, name, meta }) {
  return (
    <article className="relative flex flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-sm transition-all hover:border-primary/40 hover:shadow-md">
      <div>
        <Quote className="mb-3 h-6 w-6 text-primary/20" />
        <p className="text-sm leading-relaxed text-foreground">&ldquo;{quote}&rdquo;</p>
      </div>
      <div className="mt-6 border-t border-border pt-4">
        <p className="font-semibold text-foreground">{name}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{meta}</p>
      </div>
    </article>
  )
}

export default TestimonialCard
