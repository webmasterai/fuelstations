import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/IndustriesMarketingPage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/af/ps/industries")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/af/ps/industries"}>
      <Page />
    </MarketingRoute>
  )
}
