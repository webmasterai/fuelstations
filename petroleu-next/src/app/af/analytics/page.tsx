import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/AnalyticsMarketingPage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/af/analytics")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/af/analytics"}>
      <Page />
    </MarketingRoute>
  )
}
