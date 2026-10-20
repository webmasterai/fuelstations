'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'react-hot-toast'
import { Suspense, useState, type ReactNode } from 'react'
import { MarketLocaleProvider } from '@/context/MarketLocaleContext'
import { DocumentLocaleEffect } from '@/components/DocumentLocaleEffect'
export function AppProviders({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, staleTime: 0, refetchOnWindowFocus: true },
        },
      }),
  )

  return (
    <QueryClientProvider client={client}>
      {/*
        MarketLocaleProvider must NOT sit under Suspense fallback={null}.
        useSearchParams/suspense previously emptied SSR marketing HTML for crawlers.
      */}
      <MarketLocaleProvider>
        <DocumentLocaleEffect />
        {children}
        <Suspense fallback={null}>
          <Toaster position="top-center" />
        </Suspense>
      </MarketLocaleProvider>
    </QueryClientProvider>
  )
}
