import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/HomePage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/af/ps")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/af/ps"}>
      <Page />
    </MarketingRoute>
  )
}
