import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/DevelopersMarketingPage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/af/developers")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/af/developers"}>
      <Page />
    </MarketingRoute>
  )
}
