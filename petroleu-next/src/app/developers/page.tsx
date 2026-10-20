import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/DevelopersMarketingPage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/developers")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/developers"}>
      <Page />
    </MarketingRoute>
  )
}
