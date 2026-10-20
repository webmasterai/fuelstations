import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/ReportsMarketingPage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/product/reports")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/product/reports"}>
      <Page />
    </MarketingRoute>
  )
}
