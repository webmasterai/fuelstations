import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/FeaturesMarketingPage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/features")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/features"}>
      <Page />
    </MarketingRoute>
  )
}
