import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/PricingMarketingPage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/pricing")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/pricing"}>
      <Page />
    </MarketingRoute>
  )
}
