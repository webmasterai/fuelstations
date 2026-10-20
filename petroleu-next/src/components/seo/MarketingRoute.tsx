import type { ReactNode } from 'react'
import { HydrationBoundary } from '@tanstack/react-query'
import { dehydrateMarketingState } from '@/lib/seo/prefetchMarketing'

/**
 * Server component: prefetches CMS queries for `pathname` and hydrates them into the
 * client QueryClient so the marketing page renders real content in the initial HTML.
 */
export async function MarketingRoute({
  pathname,
  children,
}: {
  pathname: string
  children: ReactNode
}) {
  const state = await dehydrateMarketingState(pathname)
  return <HydrationBoundary state={state}>{children}</HydrationBoundary>
}

export { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
