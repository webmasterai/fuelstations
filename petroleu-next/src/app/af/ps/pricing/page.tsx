import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/PricingMarketingPage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/af/ps/pricing")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/af/ps/pricing"}>
      <Page />
    </MarketingRoute>
  )
}
