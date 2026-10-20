import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/HomePage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/af")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/af"}>
      <Page />
    </MarketingRoute>
  )
}
