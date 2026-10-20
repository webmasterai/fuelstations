import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/PricingMarketingPage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/af/en/pricing")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/af/en/pricing"}>
      <Page />
    </MarketingRoute>
  )
}
