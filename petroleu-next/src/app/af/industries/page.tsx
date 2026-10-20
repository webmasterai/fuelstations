import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/IndustriesMarketingPage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/af/industries")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/af/industries"}>
      <Page />
    </MarketingRoute>
  )
}
