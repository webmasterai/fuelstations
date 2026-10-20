import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/AboutMarketingPage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/af/about")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/af/about"}>
      <Page />
    </MarketingRoute>
  )
}
