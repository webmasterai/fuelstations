'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

export function FaqItem({ question, answer, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <details
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="group py-2"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-left text-base font-medium text-foreground transition-colors hover:text-primary marker:content-none [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 break-words">{question}</span>
        <ChevronDown
          aria-hidden
          className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </summary>
      <p className="pb-4 text-sm leading-relaxed text-muted-foreground">{answer}</p>
    </details>
  )
}

export default FaqItem
